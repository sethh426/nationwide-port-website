// Discovery catalog only. None of these candidates is authorized for ingestion yet.
export const PARCEL_SOURCE_CANDIDATES = [
  {id:"FL-001",state:"FL",publisher:"Florida Department of Revenue / Florida GIO",catalog:"https://geodata.floridagio.gov/datasets/florida-statewide-parcels/about",endpoint:"https://services9.arcgis.com/Gh9awoU677aKree0/ArcGIS/rest/services/Florida_Statewide_Cadastral/FeatureServer/0",mode:"arcgis",coverage:"statewide",enabled:false},
  {id:"MA-001",state:"MA",publisher:"MassGIS",catalog:"https://www.mass.gov/info-details/massgis-data-property-tax-parcels",endpoint:null,mode:"arcgis_or_download",coverage:"statewide",enabled:false},
  {id:"TX-001",state:"TX",publisher:"Texas Geographic Information Office",catalog:"https://geographic.texas.gov/stratmap/land-parcels.html",endpoint:null,mode:"download",coverage:"participating counties",enabled:false},
  {id:"GA-001",state:"GA",publisher:null,catalog:null,endpoint:null,mode:"county_discovery",coverage:"Fulton County initial target; source pending",enabled:false},
  {id:"CA-001",state:"CA",publisher:null,catalog:"https://ucanr.edu/program/informatics-and-gis-program/finding-and-using-parcel-data-california",endpoint:null,mode:"county_discovery",coverage:"county sources pending",enabled:false},
] as const;
