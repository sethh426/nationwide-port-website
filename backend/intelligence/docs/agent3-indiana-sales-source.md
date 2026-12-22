# Indiana sales disclosure candidate — disabled
Reviewed 2026-12-21.
- https://stats.indiana.edu/topic/sdf.asp
- https://stats.indiana.edu/about/sdf.asp
- https://www.in.gov/dlgf/assessments/sales-disclosure-form-information
- https://www.in.gov/dlgf/reports-and-data/data-submission/
- https://regulations.justia.com/states/indiana/title-50/article-26/rule-20/section-4/

Publisher documents 2021-forward ZIP archives containing five quoted tab-delimited files and metadata workbook. Current year cumulative weekly updates have incomplete county coverage; prior years statewide; corrections possible. DLGF submission names SALEDISC, SALEPARCEL, SALECONTAC, SDISCADDCI, SDISCADDAR are documented, but actual published archive headers and join keys remain unverified.

Plan: inspect archive metadata and actual headers after usage approval; join disclosure and parcel tables on verified composite keys; reject multiple forms/parcels, ambiguous identity, nonmarket transfers and unknown historical vacancy. Published submission fields C1_Sheriff_Sale, C2_Short_Sale, C3_Quitclaim, C4_Auction, C6_Multiple_Forms, C7_Conveyance_Date and C9_Num_Parcels are candidates, not confirmed export headers. Negative exclusion flags alone do not establish arms-length status. Resolve canonical parcel identity and historical land use through trusted evidence. Ignore contact tables and personal contact fields. Retain source version, record key and retrieval date; handle revisions without double counting.

Activation gates: commercial use and automated access review, bounded download and archive inspection, verified metadata and schema, county coverage manifest, historical vacancy and transaction classification evidence, canonical parcel resolver, tests and integration approval. No live download or production ingestion has occurred. Attribution: Sales Disclosure Form Database, STATS Indiana.
