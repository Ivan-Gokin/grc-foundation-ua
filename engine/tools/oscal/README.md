# OSCAL schemas

`schemas/oscal_catalog_schema.json` and `schemas/oscal_mapping_schema.json` are the official JSON schemas of OSCAL 1.2.3, from the release assets at https://github.com/usnistgov/OSCAL/releases/tag/v1.2.3. They are unchanged. They are a work of NIST and are in the public domain (CC0 1.0 worldwide, https://github.com/usnistgov/OSCAL/blob/main/LICENSE.md).

`engine/scripts/test_oscal.js` uses them to validate the export that `engine/scripts/oscal.py` writes to `_site/oscal/`. When a new OSCAL version comes out, replace both files and change `OSCAL_VERSION` in `engine/scripts/oscal.py`.
