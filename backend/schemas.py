"""Public, versioned studio contracts. Units in field names are intentional."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Method = Literal["batik_tulis", "batik_cap", "mill_digital"]
UnitScore = Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]
Identifier = Annotated[str, Field(pattern=r"^[a-z0-9][a-z0-9-]{0,70}$")]
Hex = Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]
ShortText = Annotated[str, Field(min_length=1, max_length=120)]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)


class Credit(Contract):
    artisan: ShortText
    basis_points: Annotated[int, Field(gt=0, le=10000)]


class UploadInfo(Contract):
    name: ShortText
    region: ShortText
    country: ShortText
    credits: list[Credit] = Field(min_length=1, max_length=8)
    usage: Literal["operator_declared"]
    restricted: bool = False

    @model_validator(mode="after")
    def balanced(self):
        if sum(row.basis_points for row in self.credits) != 10000:
            raise ValueError("Contributor shares must total 10,000 basis points.")
        if len({row.artisan.casefold() for row in self.credits}) != len(self.credits):
            raise ValueError("Use one share for each contributor.")
        return self


ProfileType = Literal[
    "Batik motif", "Shared motif", "Regional tradition", "Making technique"
]


class ArchiveSource(Contract):
    title: ShortText
    url: str


class Swatch(Contract):
    id: Identifier
    accession: str
    name: str
    family: str
    profile_types: list[ProfileType] = Field(default_factory=list)
    crafts: list[ShortText] = Field(default_factory=list)
    aliases: list[ShortText] = Field(default_factory=list)
    related_sources: list[ArchiveSource] = Field(default_factory=list)
    region: str
    country: str
    description: str
    source_url: str | None
    source_title: str
    palette: list[Hex]
    credit: str
    restricted: bool
    cultural_note: str
    kind: Literal["study", "upload"]
    credits: list[Credit]
    rights_basis: Literal["procedural_study", "operator_declared"]
    image_url: str
    sha256: str


class Generate(Contract):
    swatch_ids: list[Identifier] = Field(min_length=1, max_length=3)
    method: Method = "batik_cap"
    max_dye_baths: int = Field(ge=2, le=6, default=4)
    motif_scale_mm: int = Field(ge=20, le=150, default=80)
    seed: int = Field(ge=0, le=2_147_483_647, default=17)

    rotation: Literal[0, 90, 180, 270] = 0
    density: int = Field(ge=1, le=3, default=1)
    layout: Literal["straight", "mirror", "half_drop"] = "straight"
    colours: list[Hex | None] = Field(default_factory=list, max_length=6)
    recolour_of: Identifier | None = None

    @model_validator(mode="after")
    def channel_count(self):
        if len(self.colours) > self.max_dye_baths:
            raise ValueError("Select a dye bath for each colour in the palette.")
        if self.recolour_of and not self.colours:
            raise ValueError("A colourway requires a palette.")
        return self

    @field_validator("swatch_ids")
    @classmethod
    def unique(cls, value):
        if len(set(value)) != len(value):
            raise ValueError("Each context swatch must be distinct.")
        return value


class Classification(Contract):
    source_id: Identifier
    motif: str
    probability: UnitScore


class Calibration(Contract):
    method: str
    scope: str
    calibration_count: int
    evaluation_count: int
    temperature: float
    multiclass_brier: float
    expected_calibration_error: UnitScore


class Guardrail(Contract):
    is_restricted: bool
    explanation: str
    flagged_source_ids: list[Identifier]
    policy_reference: str


class Rewards(Contract):
    seamless_continuity_score: UnitScore
    wax_line_feasibility_score: UnitScore
    dye_containment_score: UnitScore
    wax_applicable: bool
    minimum_required_wax_mm: float | None
    measured_min_wax_mm: float
    measured_p10_wax_mm: float
    wax_coverage_fraction: UnitScore
    seam_pass: bool
    wax_pass: bool | None
    containment_pass: bool | None


class Layer(Contract):
    index: int
    hex: Hex
    coverage: UnitScore
    svg_url: str
    mask_url: str
    overlay_url: str


class ManufacturingSpec(Contract):
    repeat_width_mm: int
    repeat_height_mm: int
    nominal_dpi: float
    working_space: str
    quantization_space: str
    proposed_reserve_bath: int | None
    repeat_file: str
    wax_mask_file: str
    channel_files: list[str]
    process_note: str


class Attribution(Contract):
    source_id: Identifier
    accession: str
    artwork_sha256: str
    artisan: str
    share_bps: Annotated[int, Field(ge=0, le=10000)]
    rights_basis: Literal["procedural_study", "operator_declared"]


class Generation(Contract):
    schema_version: Literal["1.0"]
    id: Identifier
    created_at: str
    adapter: str
    constraints: Generate
    source_names: list[str]
    tile_size_px: int
    motif_classification: list[Classification]
    calibration: Calibration
    cultural_guardrail: Guardrail
    verifiable_rewards: Rewards
    decision: Literal["sample_ready", "review"]
    manufacturing: ManufacturingSpec
    layers: list[Layer]
    attribution: list[Attribution]
    repeat_url: str
    wax_mask_url: str
    bundle_url: str


class HistoryItem(Contract):
    id: Identifier
    created_at: str
    constraints: Generate
    source_names: list[str]
    decision: Literal["sample_ready", "review"]
    repeat_url: str
