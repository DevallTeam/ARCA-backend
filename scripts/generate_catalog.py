"""Genera docs/catalog.json y src/catalog/catalog.generated.ts desde el XLSForm (hoja choices).

Uso: python -I -X utf8 scripts/generate_catalog.py
El catalogo es la fuente unica de opciones: el backend lo usa para validar y la app movil
lo copia (mismo JSON) para funcionar offline.
"""
import json
import pathlib
import openpyxl

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "docs" / "auhC6noPd6ZsVfrjF5UDJt.xlsx"

wb = openpyxl.load_workbook(SRC, data_only=True)
rows = list(wb["choices"].iter_rows(values_only=True))
header = rows[0]
catalog: dict[str, list[dict]] = {}
for r in rows[1:]:
    if not r[0]:
        continue
    item = {"value": str(r[1]), "label": str(r[2])}
    if len(r) > 3 and r[3]:
        item["canton"] = str(r[3])
    catalog.setdefault(r[0], []).append(item)

catalog["canton"].sort(key=lambda i: i["label"].lower())
catalog["parroquia"].sort(key=lambda i: (i["canton"], i["label"].lower()))

# Listas propias de este proyecto (no existen en el XLSForm original).
catalog["ayuda"] = [
    {"value": v, "label": l}
    for v, l in [
        ("ninguna", "No recibió ayuda"),
        ("alimentos", "Alimentos"),
        ("agua", "Agua segura"),
        ("alojamiento", "Alojamiento temporal"),
        ("dormir", "Colchones / frazadas"),
        ("ropa", "Ropa y calzado"),
        ("higiene", "Kit de higiene"),
        ("limpieza", "Kit de limpieza"),
        ("cocina", "Cocina y menaje"),
        ("medica", "Atención médica"),
        ("medicinas", "Medicinas"),
        ("psico", "Apoyo emocional"),
        ("ayudas_tec", "Ayudas técnicas"),
        ("bebes", "Pañales / leche para bebés"),
        ("dinero", "Bono / apoyo económico"),
        ("materiales", "Materiales de construcción"),
        ("otro", "Otra ayuda"),
    ]
]

(ROOT / "docs" / "catalog.json").write_text(
    json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8"
)
ts = (
    "// GENERADO por scripts/generate_catalog.py. No editar a mano.\n"
    f"export const CATALOG = {json.dumps(catalog, ensure_ascii=False, indent=2)} as const;\n"
)
out = ROOT / "src" / "catalog"
out.mkdir(parents=True, exist_ok=True)
(out / "catalog.generated.ts").write_text(ts, encoding="utf-8")
print({k: len(v) for k, v in catalog.items()})
