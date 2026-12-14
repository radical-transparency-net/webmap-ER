export interface RTRelationDef {
  rel: string;
  rfc: string;
  description: string;
  defaultRole: string;
  signposting: boolean;
}

export const RT_RELATIONS: Record<string, RTRelationDef> = {
  profile: {
    rel: 'profile',
    rfc: 'RFC 6906',
    description: 'Declares conformance to a functional specification or schema profile.',
    defaultRole: 'profile',
    signposting: true
  },
  describedby: {
    rel: 'describedby',
    rfc: 'RFC 8288',
    description: 'Links to descriptive machine-readable metadata (e.g. JSON-LD, Turtle).',
    defaultRole: 'metadata',
    signposting: true
  },
  'cite-as': {
    rel: 'cite-as',
    rfc: 'RFC 8574',
    description: 'Permanent persistent identifier for citation (DOI, Handle, URN).',
    defaultRole: 'persistent_id',
    signposting: true
  },
  type: {
    rel: 'type',
    rfc: 'RFC 8288',
    description: 'Conceptual RDF/schema type of the resource (e.g. dcat:Dataset).',
    defaultRole: 'resource_type',
    signposting: true
  },
  item: {
    rel: 'item',
    rfc: 'RFC 6573',
    description: 'Links a collection/catalog to a member item resource.',
    defaultRole: 'resource',
    signposting: true
  },
  collection: {
    rel: 'collection',
    rfc: 'RFC 6573',
    description: 'Links a resource back to its parent collection or catalog.',
    defaultRole: 'catalog',
    signposting: true
  },
  linkset: {
    rel: 'linkset',
    rfc: 'RFC 9264',
    description: 'Points to a dedicated RFC 9264 linkset document exposing relations.',
    defaultRole: 'linkset',
    signposting: true
  },
  alternate: {
    rel: 'alternate',
    rfc: 'RFC 8288',
    description: 'Links to an alternate format or profile representation.',
    defaultRole: 'alternate',
    signposting: false
  },
  'service-desc': {
    rel: 'service-desc',
    rfc: 'RFC 8631',
    description: 'Machine-readable API description (OpenAPI, GraphQL).',
    defaultRole: 'service_desc',
    signposting: false
  },
  'service-doc': {
    rel: 'service-doc',
    rfc: 'RFC 8631',
    description: 'Human-readable documentation for API or service.',
    defaultRole: 'service_doc',
    signposting: false
  },
  self: {
    rel: 'self',
    rfc: 'RFC 4287',
    description: 'Identity anchor linking a negotiated representation variant back to its conceptual resource URI.',
    defaultRole: 'resource',
    signposting: false
  },
  canonical: {
    rel: 'canonical',
    rfc: 'RFC 6596',
    description: 'Author-preferred canonical URI across duplicate or variant representations.',
    defaultRole: 'resource',
    signposting: false
  },
  describes: {
    rel: 'describes',
    rfc: 'RFC 6892',
    description: 'Links a metadata description resource back to the core digital asset it describes.',
    defaultRole: 'resource',
    signposting: true
  },
  'api-catalog': {
    rel: 'api-catalog',
    rfc: 'RFC 9727',
    description: 'Points to a machine-readable registry (linkset) of available API endpoints.',
    defaultRole: 'catalog',
    signposting: false
  },
  'service-meta': {
    rel: 'service-meta',
    rfc: 'RFC 8631',
    description: 'Machine-readable service metadata for an API endpoint.',
    defaultRole: 'metadata',
    signposting: false
  },
  status: {
    rel: 'status',
    rfc: 'RFC 8631',
    description: 'Points to service availability, uptime, or health status information.',
    defaultRole: 'status',
    signposting: false
  },
  'latest-version': {
    rel: 'latest-version',
    rfc: 'RFC 5829',
    description: 'Points from a conceptual series to its most recent authoritative release.',
    defaultRole: 'latest_version',
    signposting: false
  },
  'predecessor-version': {
    rel: 'predecessor-version',
    rfc: 'RFC 5829',
    description: 'Links a release back to the immediately preceding version.',
    defaultRole: 'release',
    signposting: false
  },
  'version-history': {
    rel: 'version-history',
    rfc: 'RFC 5829',
    description: 'Points to a full release ledger or changelog for the resource series.',
    defaultRole: 'version_history',
    signposting: false
  },
  timemap: {
    rel: 'timemap',
    rfc: 'RFC 7089',
    description: 'Memento TimeMap listing temporal versions and archived states of a resource.',
    defaultRole: 'version_history',
    signposting: false
  }
};
