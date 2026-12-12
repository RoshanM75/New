"use client";

import { useAsset } from "@/components/Asset";
import { useId } from "react";

type Kind = "kemeja" | "kebaya" | "tunic";
type GarmentProps = { kind: Kind; texture: string; scaleMm: number; heightRatio?: number };

interface Draft {
  name: string;
  unitsPerMm: number;
  leftSleeve: string;
  rightSleeve: string;
  leftCuff: string;
  rightCuff: string;
  body: string;
  hem: string;
  folds: string[];
}

// Each draft has a physical drawing scale. Sleeve grains rotate separately.
const drafts: Record<Kind, Draft> = {
  kemeja: {
    name: "Kemeja short-sleeve shirt",
    unitsPerMm: 0.45,
    leftSleeve:
      "M146 82 Q127 85 116 99 L68 178 Q88 193 117 204 L142 158 Q157 128 157 103 Z",
    rightSleeve:
      "M294 82 Q314 86 324 99 L371 178 Q352 194 323 204 L298 158 Q284 130 283 103 Z",
    leftCuff: "M71 173 Q92 188 120 198",
    rightCuff: "M368 173 Q348 188 320 198",
    body: "M190 64 Q205 56 220 57 Q241 56 251 64 L296 82 Q287 111 300 143 Q309 164 308 194 L314 367 Q304 375 284 378 Q250 380 221 389 Q195 382 158 380 Q130 377 125 369 L132 195 Q132 163 140 144 Q154 111 145 82 Z",
    hem: "M127 363 Q138 374 161 374 Q195 376 221 383 Q251 375 283 373 Q302 371 313 362",
    folds: [
      "M151 104 Q171 142 159 201 Q161 150 148 124 Z",
      "M297 133 C277 165 290 194 279 219 Q296 191 299 155 Z",
      "M142 233 Q150 278 140 346 Q155 311 151 285 Z",
      "M271 259 Q290 299 294 354 Q298 321 286 290 Z",
      "M183 308 Q186 349 176 379 L168 376 Q177 357 183 308 Z",
    ],
  },
  kebaya: {
    name: "Kebaya long-sleeve blouse",
    unitsPerMm: 0.45,
    leftSleeve:
      "M154 78 Q133 80 125 107 Q112 155 106 188 L83 335 Q97 344 116 347 L148 218 Q155 196 163 151 Q175 108 154 78 Z",
    rightSleeve:
      "M286 78 Q307 81 315 107 Q328 155 334 188 L357 335 Q343 344 324 347 L292 218 Q285 196 277 151 Q265 108 286 78 Z",
    leftCuff: "M85 326 Q99 336 118 338",
    rightCuff: "M355 326 Q341 336 322 338",
    body: "M193 58 Q206 54 220 55 Q236 53 247 58 L287 78 Q282 112 288 148 Q282 179 277 199 Q265 233 278 266 L314 365 Q274 380 241 406 Q229 387 220 365 Q211 388 198 406 Q167 380 126 365 L162 266 Q175 233 163 199 Q155 174 151 149 Q160 111 153 78 Z",
    hem: "M128 359 Q161 372 196 399 M201 399 Q211 382 220 361 Q228 381 242 400 Q277 374 311 360",
    folds: [
      "M156 111 C165 145 170 170 181 180 Q160 171 154 130 Z",
      "M282 126 Q270 172 248 190 Q270 182 279 155 Z",
      "M174 225 Q185 240 194 244 Q179 244 166 234 Z",
      "M271 214 Q257 240 246 252 Q262 246 275 229 Z",
      "M176 272 Q166 326 144 365 Q166 344 174 313 Z",
      "M259 272 Q273 316 281 373 Q286 345 274 311 Z",
    ],
  },
  tunic: {
    name: "Three-quarter sleeve resort tunic",
    unitsPerMm: 0.43,
    leftSleeve:
      "M154 76 Q129 82 118 108 L71 238 Q91 250 112 254 L154 167 Q167 136 169 96 Z",
    rightSleeve:
      "M286 76 Q312 83 322 108 L369 238 Q350 250 328 254 L286 167 Q273 136 271 96 Z",
    leftCuff: "M73 230 Q91 242 115 246",
    rightCuff: "M367 230 Q348 242 325 246",
    body: "M193 59 Q207 53 220 54 Q236 54 247 59 L288 77 Q281 114 292 149 Q298 164 298 191 Q293 224 297 254 L321 392 Q296 410 253 415 Q220 421 191 416 Q149 410 120 393 L143 254 Q147 222 142 193 Q141 169 148 149 Q161 118 152 77 Z",
    hem: "M122 388 Q151 404 190 410 Q226 417 254 410 Q296 405 319 388",
    folds: [
      "M155 109 Q174 140 164 189 Q166 155 150 127 Z",
      "M287 122 Q272 157 275 182 Q278 168 291 148 Z",
      "M144 227 Q161 275 135 382 Q153 337 155 298 Z",
      "M259 215 Q277 254 276 321 Q282 282 273 247 Z",
      "M186 309 Q188 350 171 409 L178 409 Q192 374 186 309 Z",
      "M281 326 Q301 358 303 401 L312 396 Q303 355 281 326 Z",
    ],
  },
};

function Button({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cy="0.8" r="2.1" fill="#332b26" opacity=".49" />
      <circle r="1.65" fill="#d4c7a9" stroke="#4c4034" strokeWidth=".6" />
      <path d="M-.6 .4 L.6 -.4" stroke="#50463c" strokeWidth=".65" />
    </g>
  );
}

function ShirtDetails({ fabric }: { fabric: string }) {
  const pocket =
    "M245 155 Q259 157 278 153 L278 183 Q271 190 261 194 Q250 190 245 185 Z";
  return (
    <g>
      <path d="M194 67 Q220 80 246 67 L221 104 Z" fill="#4b4136" />
      <path
        d="M215 99 L224 99 L224 386 L216 388 Z"
        fill={fabric}
        stroke="#322e27"
        strokeOpacity=".6"
        strokeWidth=".9"
      />
      <path
        d="M217.3 106 V383"
        stroke="#eee0c7"
        strokeOpacity=".75"
        strokeDasharray="1.6 1.3"
        strokeWidth=".65"
      />
      <path d={pocket} fill={fabric} stroke="#372e29" strokeWidth="1.1" />
      <path
        d="M247 158 Q260 160 276 156 M247 160 L247 183 Q253 189 261 191 Q270 187 276 182 L276 158"
        fill="none"
        stroke="#e1d6bc"
        strokeWidth=".7"
        strokeDasharray="1.6 1.3"
      />
      <path
        d="M191 63 Q195 57 199 56 Q204 74 220 85 L204 110 L184 79 Z M249 63 Q245 57 241 56 Q236 74 220 85 L235 108 L256 78 Z"
        fill={fabric}
        stroke="#3a322a"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M188 79 L203 104 L217 86 M252 78 L236 102 L224 86"
        fill="none"
        stroke="#eee3c8"
        strokeWidth=".8"
        strokeDasharray="1.8 1.2"
      />
      {[116, 150, 185, 220, 255, 290, 325, 359].map((y) => (
        <Button x={220} y={y} key={y} />
      ))}
    </g>
  );
}

function KebayaDetails({ fabric }: { fabric: string }) {
  const plackets =
    "M191 59 Q198 100 215 153 Q224 187 222 241 L218 353 L201 402 L197 400 Q213 360 212 341 L215 210 Q215 171 205 147 Q190 100 183 66 Z M248 58 Q240 107 226 154 Q217 188 220 240 L224 350 L241 402 L245 399 Q230 355 231 340 L225 202 Q225 178 236 148 Q251 104 256 66 Z";
  return (
    <g>
      <path
        d="M191 59 Q220 76 249 59 Q239 112 220 168 Q204 116 191 59 Z"
        fill="#d8c9ad"
        stroke="#50483c"
        strokeWidth="1"
      />
      <path
        d="M195 68 Q220 84 245 68 M200 81 Q220 93 241 81"
        fill="none"
        stroke="#b5a68a"
        strokeWidth=".9"
      />
      <path
        d={plackets}
        fill={fabric}
        stroke="#4d3b2e"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="M188 64 Q197 111 211 152 Q220 180 218 215 L215 342 Q214 372 200 398 M252 63 Q243 109 229 152 Q220 185 222 216 L228 342 Q228 366 242 399"
        fill="none"
        stroke="#e2d6ae"
        strokeWidth="1.25"
        strokeDasharray="2 1.8"
      />
      {[181, 206, 231].map((y) => (
        <g
          key={y}
          transform={`translate(220 ${y})`}
          fill="#bb9866"
          stroke="#4e3d2e"
          strokeWidth=".8"
        >
          <path d="M-6 0 Q-4 -3 0 -1.5 Q4 -3 6 0 Q3 3 0 1.5 Q-3 3 -6 0 Z" />
          <circle r="1.35" fill="#e8d2a0" />
        </g>
      ))}
    </g>
  );
}

function TunicDetails({ fabric }: { fabric: string }) {
  return (
    <g>
      <path
        d="M190 60 Q219 50 250 60 Q248 81 228 90 L220 119 L211 90 Q191 81 190 60 Z"
        fill="#696052"
        stroke="#453c32"
        strokeWidth="1.1"
      />
      <path
        d="M186 61 L193 57 Q193 83 215 87 L220 103 L225 87 Q247 78 247 57 L254 61 Q253 84 230 94 L221 122 L218 122 L208 94 Q187 85 186 61 Z"
        fill={fabric}
        stroke="#3c342e"
        strokeWidth=".95"
      />
      <path
        d="M189 65 Q192 85 212 91 L219 112 M251 65 Q245 86 228 91 L222 111"
        fill="none"
        stroke="#e0d4b6"
        strokeWidth=".75"
        strokeDasharray="1.6 1.6"
      />
      <path
        d="M128 353 L123 387 L134 387 M312 353 L317 387 L307 389"
        fill="none"
        stroke="#463c32"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
    </g>
  );
}

export default function Garment({ kind, texture, scaleMm, heightRatio = 1 }: GarmentProps) {
  const id = `garment-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const resolvedTexture = useAsset(texture);
  const draft = drafts[kind];
  const millimeters = Number.isFinite(scaleMm)
    ? Math.min(150, Math.max(20, scaleMm))
    : 80;
  const repeat = millimeters * draft.unitsPerMm;
  const repeatHeight = repeat * heightRatio;
  const ref = (part: string) => `url(#${id}-${part})`;
  const grains = [
    { key: "body", transform: "translate(218 53)" },
    { key: "left", transform: "rotate(18 150 105)" },
    { key: "right", transform: "rotate(-18 290 105)" },
    { key: "facing", transform: "translate(7 13) rotate(4 220 83)" },
  ];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="40 27 360 413"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-labelledby={`${id}-title ${id}-desc`}
      style={{ display: "block" }}
    >
      <title id={`${id}-title`}>{`${draft.name} with generated textile`}</title>
      <desc id={`${id}-desc`}>
        Front production flat with a {millimeters} millimeter fabric repeat
        mapped separately to the body, sleeves, and facing.
      </desc>
      <defs>
        {grains.map((grain) => (
          <pattern
            key={grain.key}
            id={`${id}-${grain.key}`}
            patternUnits="userSpaceOnUse"
            patternContentUnits="userSpaceOnUse"
            width={repeat}
            height={repeatHeight}
            patternTransform={grain.transform}
          >
            <rect width={repeat} height={repeatHeight} fill="#beae91" />
            {resolvedTexture && (
              <image
                href={resolvedTexture}
                width={repeat}
                height={repeatHeight}
                preserveAspectRatio="none"
              />
            )}
          </pattern>
        ))}
        <clipPath id={`${id}-front-clip`}>
          <path d={draft.body} />
        </clipPath>
        <linearGradient
          id={`${id}-drape`}
          x1="0"
          y1=".1"
          x2="1"
          y2=".25"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor="#17130f" stopOpacity=".29" />
          <stop offset=".13" stopColor="#221c16" stopOpacity=".09" />
          <stop offset=".21" stopColor="#fff6db" stopOpacity=".16" />
          <stop offset=".29" stopColor="#221b12" stopOpacity=".1" />
          <stop offset=".36" stopColor="#fff6db" stopOpacity=".14" />
          <stop offset=".5" stopColor="#fff6df" stopOpacity=".035" />
          <stop offset=".67" stopColor="#1b1612" stopOpacity=".08" />
          <stop offset=".81" stopColor="#fff6dd" stopOpacity=".13" />
          <stop offset="1" stopColor="#1e1814" stopOpacity=".29" />
        </linearGradient>
        <linearGradient
          id={`${id}-sleeve`}
          x1="0"
          y1="0"
          x2=".18"
          y2="1"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor="#fbf0ce" stopOpacity=".14" />
          <stop offset=".48" stopColor="#311f17" stopOpacity=".04" />
          <stop offset="1" stopColor="#251d16" stopOpacity=".24" />
        </linearGradient>
      </defs>
      <g strokeLinejoin="round" strokeLinecap="round">
        <path
          d={draft.leftSleeve}
          fill={ref("left")}
          stroke="#38312a"
          strokeWidth="1.5"
        />
        <path
          d={draft.rightSleeve}
          fill={ref("right")}
          stroke="#38312a"
          strokeWidth="1.5"
        />
        <path
          d={`${draft.leftSleeve} ${draft.rightSleeve}`}
          fill={ref("sleeve")}
        />
        <path
          d={`${draft.leftCuff} ${draft.rightCuff}`}
          fill="none"
          stroke="#362f29"
          strokeOpacity=".83"
          strokeWidth="1.4"
        />
        <path
          d={`${draft.leftCuff} ${draft.rightCuff}`}
          transform="translate(0 2)"
          fill="none"
          stroke="#eee2cd"
          strokeWidth=".85"
          strokeDasharray="1.65 1.6"
        />
        <path
          d={draft.body}
          fill={ref("body")}
          stroke="#352e28"
          strokeWidth="1.55"
        />
        <g clipPath={ref("front-clip")}>
          <path d={draft.body} fill={ref("drape")} />
          {draft.folds.map((fold) => (
            <g key={fold}>
              <path d={fold} transform="translate(-3 0)" fill="#fff5d7" opacity=".12" />
              <path d={fold} fill="#251b15" opacity=".2" />
            </g>
          ))}
        </g>
        <path
          d={draft.hem}
          fill="none"
          stroke="#e7ddc5"
          strokeOpacity=".82"
          strokeWidth=".85"
          strokeDasharray="1.8 1.5"
        />
        {kind === "kemeja" && <ShirtDetails fabric={ref("facing")} />}
        {kind === "kebaya" && <KebayaDetails fabric={ref("facing")} />}
        {kind === "tunic" && <TunicDetails fabric={ref("facing")} />}
      </g>
    </svg>
  );
}
