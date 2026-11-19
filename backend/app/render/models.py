from typing import Annotated, Literal, Union
from pydantic import BaseModel, Field


class DocumentMeta(BaseModel):
    label: str
    value: str


class ParagraphBlock(BaseModel):
    type: Literal["paragraph"]
    text: str
    emphasis: Literal["normal", "strong", "muted"] | None = None


class HeadingBlock(BaseModel):
    type: Literal["heading"]
    level: Literal[1, 2, 3]
    text: str


class TableColumn(BaseModel):
    key: str
    label: str
    align: Literal["left", "right", "center"] | None = None
    mono: bool | None = None
    width: str | None = None


class TableBlock(BaseModel):
    type: Literal["table"]
    columns: list[TableColumn]
    rows: list[list[str]]
    footerRow: list[str] | None = None
    totalRow: bool | None = None


class KVItem(BaseModel):
    label: str
    value: str
    mono: bool | None = None


class KVBlock(BaseModel):
    type: Literal["kv"]
    items: list[KVItem]


class SpacerBlock(BaseModel):
    type: Literal["spacer"]
    height: int


class DividerBlock(BaseModel):
    type: Literal["divider"]


class SignatureBlock(BaseModel):
    type: Literal["signature"]
    label: str
    name: str | None = None
    useSignaturePrimary: bool | None = None


class PageBreakBlock(BaseModel):
    type: Literal["page-break"]


Block = Annotated[
    Union[
        ParagraphBlock, HeadingBlock, TableBlock, KVBlock,
        SpacerBlock, DividerBlock, SignatureBlock, PageBreakBlock,
    ],
    Field(discriminator="type"),
]


class DocumentModel(BaseModel):
    title: str
    subtitle: str | None = None
    reference: str | None = None
    meta: list[DocumentMeta] | None = None
    blocks: list[Block]
    footer: str | None = None
    confidential: bool | None = None


class RenderPdfParams(BaseModel):
    document: DocumentModel


class XlsxColumn(BaseModel):
    key: str
    label: str
    width: int | None = None
    format: Literal["text", "number", "currency"] | None = None


class RenderXlsxParams(BaseModel):
    sheetName: str
    columns: list[XlsxColumn]
    rows: list[dict[str, str | int | float]]