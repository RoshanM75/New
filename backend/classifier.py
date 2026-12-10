"""Small catalogue-family classifier calibrated on disjoint synthetic views."""

from functools import lru_cache
import json
import os
from pathlib import Path
import re
import unicodedata

import cv2
import numpy as np

from . import database
from .schemas import Calibration, Classification, Guardrail

PALACE = "https://www.kratonjogja.id/en/kagungan-dalem/12-motif-batik-larangan-keraton-yogyakarta/"


def descriptor(rgb: np.ndarray) -> np.ndarray:
    gray = cv2.cvtColor(
        cv2.resize(rgb, (96, 96), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY
    )
    gray = cv2.equalizeHist(gray).astype("float32") / 255
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1)
    angles = np.mod(np.arctan2(gy, gx), np.pi)
    hist, _ = np.histogram(angles, bins=12, range=(0, np.pi), weights=np.hypot(gx, gy))
    hist = hist / (hist.sum() + 1e-6)
    power = np.abs(np.fft.fftshift(np.fft.fft2(gray - gray.mean()))) ** 2
    y, x = np.ogrid[-48:48, -48:48]
    radial, _ = np.histogram(
        np.sqrt(x * x + y * y),
        bins=[0, 2, 4, 6, 9, 12, 17, 24, 34, 46, 70],
        weights=power,
    )
    radial /= max(radial.sum(), 1)
    shifts = [
        np.mean(np.abs(gray - np.roll(gray, step, axis=axis)))
        for axis in (0, 1)
        for step in (2, 4, 8, 16, 24, 32, 48)
    ]
    _, binary = cv2.threshold(
        (gray * 255).astype("uint8"), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU
    )
    contours, _ = cv2.findContours(binary, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    areas = [cv2.contourArea(c) / 9216 for c in contours] or [0]
    return np.r_[
        hist, radial, shifts, np.percentile(areas, [50, 80, 95, 100]), len(areas) / 100
    ]


def augmented(rgb: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    x = cv2.resize(rgb, (120, 120), interpolation=cv2.INTER_AREA)
    x = np.roll(x, rng.integers(-55, 56, size=2), axis=(0, 1))
    angle, scale = rng.uniform(-10, 10), rng.uniform(0.83, 1.18)
    matrix = cv2.getRotationMatrix2D((60, 60), angle, scale)
    x = cv2.warpAffine(x, matrix, (120, 120), borderMode=cv2.BORDER_WRAP)
    if rng.random() < 0.5:
        x = cv2.GaussianBlur(x, (3, 3), 0.65)
    return np.clip(x * rng.uniform(0.8, 1.2) + rng.uniform(-12, 12), 0, 255).astype(
        "uint8"
    )


@lru_cache(maxsize=1)
def calibrated_model():
    from scipy.optimize import minimize_scalar
    from scipy.special import softmax
    from sklearn.linear_model import LogisticRegression
    from sklearn.preprocessing import StandardScaler

    # Place and process are documented by the catalogue, never inferred from pixels.
    rows = [
        s
        for s in database.swatches()
        if s.kind == "study"
        and {"Batik motif", "Shared motif"}.intersection(s.profile_types)
    ]
    images = [
        cv2.cvtColor(cv2.imread(str(database.image_path(s))), cv2.COLOR_BGR2RGB)
        for s in rows
    ]

    def views(seed: int, count: int):
        rng = np.random.default_rng(seed)
        return (
            np.array(
                [
                    descriptor(augmented(img, rng))
                    for img in images
                    for _ in range(count)
                ]
            ),
            np.repeat(np.arange(len(images)), count),
        )

    x, y = views(318, 30)
    scaler = StandardScaler().fit(x)
    model = LogisticRegression(C=0.35, max_iter=600).fit(scaler.transform(x), y)
    xc, yc = views(773, 14)
    scores = model.decision_function(scaler.transform(xc))

    def loss(temp):
        p = softmax(scores / temp, axis=1)
        return -np.log(np.maximum(p[np.arange(len(yc)), yc], 1e-12)).mean()

    temp = float(minimize_scalar(loss, method="bounded", bounds=(0.18, 5)).x)
    xt, yt = views(524, 12)
    probs = softmax(model.decision_function(scaler.transform(xt)) / temp, axis=1)
    truth = np.eye(len(rows))[yt]
    conf = probs.max(axis=1)
    correct = probs.argmax(axis=1) == yt
    ece = 0.0
    for low in np.arange(0, 1, 0.1):
        within = (conf >= low) & (conf < low + 0.1 + 1e-12)
        if within.any():
            ece += within.mean() * abs(conf[within].mean() - correct[within].mean())
    report = Calibration(
        method="Temperature-scaled multinomial logistic regression",
        scope=(
            f"Visual similarity to {len(rows)} archive motif drawings. "
            "Calibration and evaluation use separate synthetic views. "
            "Origin and making technique come from the catalogue record."
        ),
        calibration_count=len(yc),
        evaluation_count=len(yt),
        temperature=round(temp, 5),
        multiclass_brier=round(float(np.square(probs - truth).sum(axis=1).mean()), 6),
        expected_calibration_error=round(float(ece), 6),
    )
    return rows, scaler, model, temp, report


def classify(sources, images) -> tuple[list[Classification], Calibration, Guardrail]:
    features = np.array([descriptor(im) for im in images])
    if model_path := os.environ.get("BATIK_FROZEN_MODEL"):
        # The static release contains the fitted coefficients and their original calibration report.
        fitted = json.loads(Path(model_path).read_text())
        references = {s.id: s for s in database.swatches() if s.kind == "study"}
        rows = [references[key] for key in fitted["classes"]]
        scaled = (features - fitted["mean"]) / fitted["scale"]
        scores = scaled @ np.array(fitted["coef"]).T + fitted["intercept"]
        temp, report = (
            fitted["temperature"],
            Calibration.model_validate(fitted["report"]),
        )
    else:
        rows, scaler, model, temp, report = calibrated_model()
        scores = model.decision_function(scaler.transform(features))
    logits = scores / temp
    weights = np.exp(logits - logits.max(axis=1, keepdims=True))
    probs = weights / weights.sum(axis=1, keepdims=True)
    entries = []
    flagged, reasons = [], []
    for source, p in zip(sources, probs):
        for idx in np.argsort(-p):
            entries.append(
                Classification(
                    source_id=source.id,
                    motif=rows[idx].family,
                    probability=round(float(p[idx]), 8),
                )
            )
        raw = unicodedata.normalize("NFKD", source.name + " " + source.family)
        name = re.sub(r"[^a-z]+", " ", raw.lower()).strip()
        named = any(
            word in name
            for word in (
                "parang rusak barong",
                "parang barong",
                "parang rusak gendreh",
                "larangan",
            )
        )
        near_parang = any(
            "parang" in row.family.casefold() and prob >= 0.5
            for row, prob in zip(rows, p)
        )
        if source.restricted or named:
            flagged.append(source.id)
            reasons.append(
                f"{source.name} carries a restriction or a documented court-motif name."
            )
        elif source.kind == "upload" and near_parang:
            flagged.append(source.id)
            reasons.append(
                f"{source.name} resembles the Parang reference. The visual screen cannot resolve its royal variants; request custodian review."
            )
    explanation = (
        " ".join(reasons)
        if reasons
        else "No catalog restriction or royal-motif alert was triggered. Local custodians determine appropriate use."
    )
    return (
        entries,
        report,
        Guardrail(
            is_restricted=bool(flagged),
            explanation=explanation,
            flagged_source_ids=flagged,
            policy_reference=PALACE,
        ),
    )
