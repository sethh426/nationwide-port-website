# Agent 3 qualification foundation

Isolated pure module in server/deal-intelligence. No production route, migration, deployment or outbound requests. Existing canonical candidate ID and ParcelEvidence are inputs. Agent 2 buyer evidence must be mapped to BuyerDemandReference by a trusted server adapter; no buyer database is created. A caller must independently authenticate and validate provenance before assigning verified status; this module is not an evidence verifier. No user-supplied status may be trusted. No result certifies buildability or authorizes negotiation.

## Source candidates (disabled pending permission and live validation)
- FEMA NFHL: https://www.fema.gov/flood-maps/national-flood-hazard-layer
- USFWS NWI: https://www.fws.gov/program/national-wetlands-inventory
- USGS 3DEP: https://www.usgs.gov/3d-elevation-program
- USDA Web Soil Survey: https://websoilsurvey.nrcs.usda.gov/
- County GIS, zoning, recorded sales and legal access: jurisdiction-specific review.

These are research candidates, not verified endpoints or approved automated sources. Review licensing, coverage, query limits, geometry CRS, and failure semantics before enabling. No match is not proof of absence. Centroid checks are preliminary only.

## Integration review
Existing parcel-evidence.ts remains unchanged. Existing deal-engine.ts stores encrypted worksheets and transaction events; preserve it. Legacy calculator defaults missing critical facts to true: do not use it for qualification. Revenue summary adds alternative worksheets; do not treat its potential total as a forecast. Future deduplication must group by canonical parcel ID and exclude mutually exclusive scenarios. Admin routing, authenticated evidence retrieval, schema changes and UI wiring require coordination. No fixtures in production.

Run from backend/intelligence: npm test -- server/deal-intelligence/qualification.test.ts and npm run typecheck. Tests authored; execution not yet verified.
