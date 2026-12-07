// Express 5 leaves query values as strings and the validator applies no defaults, so a list's page is read here.
// The defaults are those of Limit and Offset in openapi.yaml.
export const pageQuery = ({ limit = '50', offset = '0' }) => ({ limit: Number(limit), offset: Number(offset) });
