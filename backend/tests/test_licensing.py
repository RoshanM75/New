"""Exercise real uploads, rights, approvals, entitlements and manual settlements."""

import io
import json
import os
import tempfile
import unittest
import zipfile
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

from backend import database
from backend.main import app


def artwork(colour=0):
    y, x = np.indices((320, 768))
    inks = np.array(
        [[30, 50, 66], [117, 88, 71], [170, 140, 109], [228, 214, 180]], dtype=np.uint8
    )
    rgb = inks[((x // 12) + (y // 36) + colour) % 4]
    out = io.BytesIO()
    Image.fromarray(rgb).save(out, format="PNG")
    return out.getvalue()


class Licensing(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        env = patch.dict(
            os.environ,
            {
                "BATIK_DATA_DIR": temp.name,
                "OPENBLAS_NUM_THREADS": "1",
                "BATIK_COMMISSION_BPS": "1500",
            },
        )
        env.start()
        self.addCleanup(env.stop)
        database.initialize()
        self.artist = self.account("maker", "artist")
        self.co = self.account("coartist", "artist")
        self.buyer = self.account("supplier", "buyer")
        self.workshop = self.account("workshop", "workshop")
        self.operator = self.account("operator", "buyer")
        with database.connection() as db:
            db.execute("UPDATE members SET role='operator' WHERE handle='operator'")
        self.public = self.client()
        self.terms = dict(
            fee_minor=10001,
            max_run=300,
            recolour=True,
            remix=True,
            training=False,
            exclusive=False,
            restricted=False,
            rights_note="Artist owns the submitted print",
        )
        self.split = [
            {"artist": "maker", "bps": 6000},
            {"artist": "coartist", "bps": 4000},
        ]

    def client(self):
        client = TestClient(
            app,
            base_url="http://testserver/api/market/",
            headers={"X-Batik-Action": "1"},
        )
        self.addCleanup(client.close)
        return client

    def account(self, name, role):
        client = self.client()
        response = client.post(
            "register",
            json=dict(
                name=name.title(), handle=name, role=role, password="long-passphrase"
            ),
        )
        self.assertEqual(response.status_code, 201, response.text)
        return client

    def upload(self, files, **changes):
        terms = {**self.terms, **changes}
        metadata = dict(
            terms=terms, collection="Studio folio", region="Kelantan", shares=self.split
        )
        return self.artist.post(
            "works",
            data={"details": json.dumps(metadata)},
            files=[
                ("files", (name, data, "application/octet-stream"))
                for name, data in files
            ],
        )

    def accept_share(self, key):
        offer = next(w for w in self.co.get("desk").json()["works"] if w["id"] == key)
        return self.co.post(
            f"works/{key}/consent", json={"agreement_id": offer["agreement_id"]}
        )

    def publish(self, key):
        self.assertEqual(self.accept_share(key).status_code, 200)
        self.assertEqual(self.artist.post(f"works/{key}/submit").status_code, 200)
        reply = self.operator.post(
            f"works/{key}/review",
            json={
                "decision": "publish",
                "note": "Rights reviewed",
                "clearance": "Artist and custodian approval on file",
            },
        )
        self.assertEqual(reply.status_code, 200, reply.text)

    def new_sheet(self, works, request_id="test-order-001", **changes):
        data = dict(
            request_id=request_id,
            work_ids=works,
            project="Hotel brief",
            use="Staff shirts",
            territory="Malaysia",
            units=140,
            method="batik_cap",
            scale_mm=80,
            workshop="workshop",
        )
        return self.buyer.post("sheets", json={**data, **changes})

    def test_guest_order_to_shared_licence_and_opt_in_story(self):
        raw = artwork()
        key = self.upload([("Orchard.png", raw)]).json()[0]["id"]
        view = "a" * 64
        visit = f"works/{key}/view"
        photo = f"works/{key}/photos/cloth"
        quote = {
            "work": key,
            "secret": "5" * 64,
            "view_id": view,
            "contact": "Buyer",
            "email": "buyer@example.org",
            "project": "Orchard",
            "use": "Uniforms",
            "territory": "Malaysia",
            "units": 110,
            "method": "mill_digital",
            "scale_mm": 80,
            "garment": "kemeja",
        }
        self.assertEqual(self.public.post("quotes", json=quote).status_code, 409)
        self.assertEqual(
            self.public.post(visit, json={"view_id": view}).status_code, 404
        )
        self.assertEqual(
            self.artist.put(
                "profile", json={"biography": "A short profile"}
            ).status_code,
            200,
        )

        def attach(who, consent):
            return who.post(
                photo,
                files={"photo": ("cloth.png", raw, "image/png")},
                data={"authorised": consent, "caption": "Detail"},
            )

        self.assertEqual(attach(self.co, True).status_code, 403)
        self.assertEqual(attach(self.artist, False).status_code, 422)
        self.assertEqual(attach(self.artist, True).status_code, 200)
        self.assertEqual(self.public.get(photo).status_code, 404)
        self.publish(key)
        self.assertEqual(self.public.get(photo).headers["content-type"], "image/jpeg")
        self.assertEqual(
            self.public.get("catalogue").json()["profiles"]["maker"], "A short profile"
        )
        for _ in range(2):
            self.assertEqual(
                self.public.post(visit, json={"view_id": view}).status_code, 200
            )
        self.assertEqual(
            self.public.post("quotes", json={**quote, "units": 301}).status_code, 422
        )
        order = self.public.post("quotes", json=quote).json()["id"]
        self.assertEqual(self.public.post("quotes", json=quote).json()["id"], order)
        path = "orders/" + order

        def open_for(client, secret=None):
            return client.post(path + "/open", json={"secret": secret})

        self.assertEqual(open_for(self.buyer).status_code, 404)
        self.assertEqual(open_for(self.public, "b" * 64).status_code, 404)
        self.assertEqual(open_for(self.operator).json()["email"], quote["email"])
        self.assertNotIn("email", open_for(self.artist).json())
        self.assertEqual(open_for(self.workshop).status_code, 404)
        self.assertEqual(self.artist.post(path + "/issue", json={}).status_code, 403)
        self.assertEqual(
            self.operator.post(
                path + "/issue", json={"workshop": "not-registered"}
            ).status_code,
            422,
        )
        self.assertEqual(
            self.operator.post(
                path + "/issue", json={"workshop": "workshop"}
            ).status_code,
            200,
        )
        self.assertEqual(open_for(self.workshop).json()["state"], "draft")
        self.assertNotIn("share_code", open_for(self.workshop).json()["sheet"])
        self.assertNotIn("share_code", self.workshop.get("desk").json()["sheets"][0])
        self.assertNotIn("approval_code", open_for(self.co).json())
        code = open_for(self.public, quote["secret"]).json()["approval_code"]
        self.assertEqual(
            self.public.post(
                "review/" + code + "/approve", json={"option": 0, "name": "Team"}
            ).status_code,
            200,
        )
        self.assertEqual(open_for(self.co).json()["state"], "invoiced")
        self.assertEqual(
            self.buyer.post(
                path + "/claim", json={"secret": quote["secret"]}
            ).status_code,
            200,
        )
        self.assertEqual(open_for(self.public, quote["secret"]).status_code, 404)
        self.assertEqual(open_for(self.buyer).json()["state"], "invoiced")
        sheet = "sheets/" + order
        self.assertEqual(self.workshop.get(sheet + "/bundle").status_code, 403)
        self.assertEqual(self.buyer.get("funnel").status_code, 403)
        self.assertEqual(self.operator.get("funnel").json()[0]["paid"], 0)
        self.assertEqual(
            self.operator.post(
                sheet + "/settle",
                json={
                    "amount_minor": 10001,
                    "reference": "bank-ref",
                    "clearance": "release",
                },
            ).status_code,
            200,
        )
        metric = self.operator.get("funnel").json()[0]
        self.assertEqual(
            [
                metric[k]
                for k in ["views", "requests", "paid", "quoted_views", "paid_views"]
            ],
            [1, 1, 1, 1, 1],
        )
        self.assertEqual(self.workshop.get(sheet + "/bundle").status_code, 200)
        self.assertEqual(self.buyer.get(sheet + "/bundle").status_code, 200)
        sample = self.workshop.post(
            sheet + "/samples",
            files={"photo": ("sample.png", raw, "image/png")},
            data={"verdict": "accepted", "note": "Private note"},
        ).json()["samples"][0]
        story = sheet + "/samples/" + sample["id"] + "/story"
        data = {
            "title": "Field notes",
            "concept": "Pattern",
            "making": "Workshop",
            "result": "Sample",
            "permission_ref": "private-ref",
            "authorised": True,
        }
        self.assertEqual(self.public.get("catalogue").json()["stories"], [])
        self.assertEqual(self.artist.post(story, json=data).status_code, 403)
        self.assertEqual(
            self.operator.post(story, json={**data, "authorised": False}).status_code,
            422,
        )
        post = self.operator.post(story, json=data)
        self.assertEqual(post.status_code, 200, post.text)
        page = self.public.get("catalogue")
        self.assertEqual(page.json()["stories"][0]["id"], post.json()["id"])
        for private in [
            "Private note",
            "private-ref",
            "buyer@example.org",
            "bank-ref",
            code,
        ]:
            self.assertNotIn(private, page.text)
        url = "stories/" + post.json()["id"] + "/photo"
        self.assertEqual(self.public.get(url).status_code, 200)
        self.assertEqual(self.operator.delete(story).status_code, 200)
        self.assertEqual(self.public.get(url).status_code, 404)
        self.artist.post(f"works/{key}/withdraw")
        self.assertEqual(self.public.get(photo).status_code, 404)

    def test_paid_colourway_and_exactly_once_earnings(self):
        master = artwork()
        resp = self.upload([("Original.png", master)])
        self.assertEqual(resp.status_code, 201, resp.text)
        key = resp.json()[0]["id"]
        self.assertEqual(self.public.get("catalogue").json()["works"], [])
        self.assertEqual(self.public.get(f"works/{key}/preview").status_code, 404)
        self.assertEqual(self.artist.post(f"works/{key}/submit").status_code, 409)
        self.publish(key)
        self.assertNotIn(
            "rights_note", self.public.get("catalogue").json()["works"][0]["terms"]
        )
        # Commercial masters never enter the legacy public swatch or generation namespace.
        self.assertIsNone(database.get_swatch(key))
        sheet = self.new_sheet([key]).json()
        self.assertEqual(self.new_sheet([key]).json()["id"], sheet["id"])
        self.assertEqual(self.new_sheet([key], units=125).status_code, 409)
        self.assertEqual(
            self.new_sheet([key], "test-over-limit", units=301).status_code, 422
        )
        self.assertEqual(sheet["quote"]["size_px"], [768, 320])
        sid, token = sheet["id"], sheet["share_code"]
        review = f"review/{token}"
        self.assertNotIn("share_code", self.public.get(review).json())
        plate = self.public.get(review + "/plates/1")
        self.assertEqual(Image.open(io.BytesIO(plate.content)).size, (240, 100))
        self.assertEqual(self.public.get(review + "/plates/3").status_code, 404)
        signed = {"name": "Client buyer", "option": 1}
        self.assertEqual(
            self.public.post(review + "/approve", json=signed).json()["state"],
            "invoiced",
        )
        self.assertEqual(
            self.public.post(
                review + "/approve", json={**signed, "option": 2}
            ).status_code,
            409,
        )
        payment = {
            "reference": "bank-144",
            "amount_minor": 10001,
            "clearance": "Job-specific approval",
        }
        order = f"sheets/{sid}"
        self.assertEqual(self.buyer.get(order + "/bundle").status_code, 403)
        self.assertEqual(
            self.buyer.post(order + "/settle", json=payment).status_code, 403
        )
        self.assertEqual(
            self.operator.post(
                order + "/settle", json={**payment, "amount_minor": 99}
            ).status_code,
            422,
        )
        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = list(
                pool.map(
                    lambda _: (
                        self.operator.post(order + "/settle", json=payment).status_code
                    ),
                    range(2),
                )
            )
        self.assertEqual(statuses, [200, 200])
        self.assertEqual(
            self.account("unrelated", "buyer").get(order + "/bundle").status_code, 403
        )
        self.assertEqual(self.public.get(order + "/bundle").status_code, 401)
        self.assertEqual(self.artist.post(f"works/{key}/withdraw").status_code, 200)
        content = self.workshop.get(order + "/bundle").content
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            spec = json.loads(archive.read("manufacturing.json"))
            licensed = json.loads(archive.read("licence.json"))
            self.assertEqual(spec["size_px"], [768, 320])
            self.assertEqual(licensed["approved_colourway"], "Soga")
            self.assertNotIn("artist-original.png", archive.namelist())
            rgb = np.array(Image.open(io.BytesIO(archive.read("repeat.png"))))
            masks = [
                np.array(Image.open(io.BytesIO(archive.read(f"bath-{i:02}-mask.png"))))
                for i in range(1, 5)
            ]
            self.assertTrue(np.all(np.sum(masks, axis=0) == 1))
            self.assertEqual(np.unique(rgb.reshape(-1, 3), axis=0).shape[0], 4)
        sample = self.workshop.post(
            order + "/samples",
            data={"verdict": "revise", "note": "Reduce ink on cuffs"},
            files={"photo": ("sample.png", master, "image/png")},
        ).json()["samples"][0]
        self.assertEqual(
            self.buyer.get(order + "/samples/" + sample["id"]).headers["content-type"],
            "image/jpeg",
        )
        all_earnings = self.operator.get("desk").json()["earnings"]
        self.assertEqual(len(all_earnings), 2)
        self.assertEqual(sum(e["amount_minor"] for e in all_earnings), 8501)
        earned = self.artist.get("desk").json()["earnings"][0]
        self.assertEqual(earned["amount_minor"], 5101)
        transfer = {"reference": "transfer-maker", "amount_minor": 5101}
        self.assertEqual(
            self.operator.post(order + "/payout/maker", json=transfer).status_code, 200
        )
        self.assertEqual(
            self.operator.post(order + "/payout/maker", json=transfer).status_code, 200
        )
        self.assertEqual(
            self.artist.get("desk").json()["earnings"][0]["payout_ref"],
            "transfer-maker",
        )
        self.assertEqual(
            self.operator.post(
                order + "/payout/coartist", json={**transfer, "amount_minor": 3400}
            ).status_code,
            409,
        )
        self.assertEqual(len(self.co.get("desk").json()["earnings"]), 1)

    def test_exclusive_reservation_clearance_and_original(self):
        self._exclusive_order(include_source=True)

    def test_payment_alone_does_not_release_the_master(self):
        self._exclusive_order()

    def _exclusive_order(self, **permission):
        master = artwork(2)
        key = self.upload(
            [("Exclusive.png", master)],
            **permission,
            exclusive=True,
            remix=False,
            restricted=True,
            recolour=False,
        ).json()[0]["id"]
        self.accept_share(key)
        self.artist.post(f"works/{key}/submit")
        decision = {"decision": "publish", "note": "Reviewed with the creator"}
        self.assertEqual(
            self.operator.post(f"works/{key}/review", json=decision).status_code, 422
        )
        self.operator.post(
            f"works/{key}/review", json={**decision, "clearance": "Written permission"}
        )
        first = self.new_sheet([key]).json()
        second = self.new_sheet([key], "second-client-job").json()
        self.assertEqual(len(first["quote"]["options"]), 1)

        def approve(s):
            return self.public.post(
                "review/" + s["share_code"] + "/approve",
                json={"name": "Client", "option": 0},
            )

        self.assertEqual(approve(first).status_code, 200)
        self.assertEqual(approve(second).status_code, 409)
        self.assertEqual(self.public.get("catalogue").json()["works"], [])
        self.buyer.post("sheets/" + first["id"] + "/cancel")
        self.assertEqual(approve(second).status_code, 200)
        order = "sheets/" + second["id"]
        data = {"reference": "paid-22", "amount_minor": 10001}
        self.assertEqual(
            self.operator.post(order + "/settle", json=data).status_code, 422
        )
        self.assertEqual(
            self.operator.post(
                order + "/settle", json={**data, "clearance": "Signed for this order"}
            ).status_code,
            200,
        )
        with zipfile.ZipFile(
            io.BytesIO(self.buyer.get(order + "/bundle").content)
        ) as z:
            self.assertIn("repeat.png", z.namelist())
            if permission:
                self.assertEqual(z.read("artist-original.png"), master)
            else:
                self.assertNotIn("artist-original.png", z.namelist())

    def test_batch_remix_and_collaborator_consent(self):
        png = artwork()
        svg = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 30"><rect width="60" height="30" fill="#b5442e"/><circle cx="23" cy="16" r="10" fill="#eeeeaa"/></svg>'
        failed = self.upload([("A.png", png), ("B.png", b"invalid")])
        self.assertEqual(failed.status_code, 422)
        self.assertFalse(self.artist.get("desk").json()["works"])
        batch = self.upload([("A.png", png), ("B.svg", svg)]).json()
        self.assertEqual(len(batch), 2)
        one, two = [r["id"] for r in batch]
        self.accept_share(one)
        update = dict(
            title="Edition I",
            collection="Studio folio",
            region="Kelantan",
            terms=self.terms,
            shares=self.split,
        )
        self.assertEqual(self.artist.put(f"works/{one}", json=update).status_code, 200)
        self.assertEqual(
            self.co.post(
                f"works/{one}/consent", json={"agreement_id": batch[0]["agreement_id"]}
            ).status_code,
            409,
        )
        self.assertEqual(self.artist.post(f"works/{one}/submit").status_code, 409)
        self.publish(one)
        self.publish(two)
        quote = self.new_sheet([one, two], mode="remix").json()["quote"]
        self.assertEqual(quote["total_minor"], 20002)
        self.assertEqual([s["work_id"] for s in quote["sources"]], [one, two])
        self.assertEqual(quote["size_px"], [512, 512])
        self.assertEqual(
            self.new_sheet([one, two], "invalid-multi-work").status_code, 422
        )

        with patch.dict(os.environ, {"BATIK_COMMISSION_BPS": "2000"}):
            next_quote = self.new_sheet([one], "new-rate-existing-work").json()["quote"]
            self.assertEqual(next_quote["sources"][0]["commission_bps"], 1500)
            self.assertEqual(
                self.public.get("catalogue").json()["commission_bps"], 2000
            )
            self.assertEqual(self.upload([("C.png", artwork(1))]).status_code, 409)

    def test_sessions_and_unapproved_mutations(self):
        self.assertEqual(
            self.public.post(
                "register",
                json=dict(
                    handle="extra",
                    name="Admin",
                    role="operator",
                    password="long-passphrase",
                ),
            ).status_code,
            422,
        )
        self.assertEqual(
            self.public.post(
                "login", json={"handle": "maker", "password": "wrong-password"}
            ).status_code,
            401,
        )
        self.assertEqual(self.artist.post("logout").status_code, 200)
        self.assertEqual(self.artist.get("desk").status_code, 401)
        self.assertEqual(
            self.artist.post(
                "login", json={"handle": "maker", "password": "long-passphrase"}
            ).status_code,
            200,
        )
        self.assertEqual(self.artist.get("session").json()["member"]["handle"], "maker")
        self.assertEqual(
            self.artist.post("logout", headers={"X-Batik-Action": ""}).status_code, 403
        )
