# Chicago buyer source review — 2026-12-21
Official catalog: https://data.cityofchicago.org/Buildings/Building-Permits/ydr8-5enu
Official preview: https://data.cityofchicago.org/Buildings/Building-Permits/ydr8-5enu/data_preview
Federal catalog: https://catalog.data.gov/dataset/building-permits-4ddae
Department: https://chicago.gov/city/en/depts/bldgs/dataset/building_permits.html
Public catalog and preview reviewed. Preview reports 855844 permit rows, updated December 19, 2026. Dataset covers 2006 onward, daily updates. ID, permit_type and issue_date documented; preview confirms PERMIT - NEW CONSTRUCTION. Department describes up to 15 contractor entries and directs users to terms before download or sharing.
Not verified: direct API response, exact current contractor field names and role values, commercial reuse terms, required disclaimer, runtime network access. Third-party descriptions disagree on contractor availability; rely on official schema and direct response before activation.
Keep both activation flags disabled. Permit activity is not purchase demand. Do not import individual names, contact details or owner data. No live buyer records imported.
Next: verify current API schema, bounded aggregate query, applicable terms and disclaimer; prefer recent permit issue dates over oldest records. Record approval evidence before enabling.