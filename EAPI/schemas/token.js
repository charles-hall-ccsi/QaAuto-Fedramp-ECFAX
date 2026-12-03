module.exports = {
    title: 'Token schema',
    type: 'object',
    required: ['access_token', 'token_type', 'expires_in', 'scope', 'jti' ],
    properties: {
        access_token: { type: 'string', minLength: 1 },
        token_type: { type: 'string', minLength: 1 },
        expires_in: { type: 'integer', minLength: 1 },
        scope: { type: 'string', minLength: 1 },
        jti: { type: 'string', minLength: 1 }
    },
    additionalProperties: false
};
