# PropSignal integration

PORT also supports the supplied MCP endpoint over Streamable HTTP and OAuth with PKCE. No API key is required for OAuth. The endpoint is https://propsignal.io/mcp/propsignal.

Open **More → PropSignal intelligence** in the private admin. The workspace provides land-post research, source catalog discovery, preliminary buyer overlap and daily market snapshot history. A researched post can be linked to an existing PORT parcel after the operator independently verifies its identity. Linking changes only the research snapshot.

## Connection

1. Apply both `server/propsignal.sql` and `server/propsignal-oauth.sql` through the controlled schema process. Grant the application role SELECT, INSERT, UPDATE and DELETE on `public.port_propsignal_oauth` as well as the markets table. Back up and verify the database and follow the installed schema-baseline guard.
2. Open More → PropSignal intelligence and select Connect PropSignal with OAuth. Sign in to PropSignal and approve Read only. The callback is `https://nationwideport.com/api/admin/propsignal/oauth/callback`. Tokens are encrypted on the server and refreshed using the provider's token endpoint. Check a market to verify actual tool access.
3. Alternatively create a PropSignal API key in your own account. Choose preview-only property read and source read scopes. Market summary requires an appropriate property read scope. Use the smallest available key caps. The provider requires an active subscription for property list searches. Confirm the plan and price before subscribing.
4. Store the key as `PROPSIGNAL_API_KEY` in the protected server environment file used by `port-intelligence.service`. Never put the key in Git, a browser field or chat.
5. Apply `server/propsignal.sql` through the existing controlled schema activation process. Back up and verify the database first, stop the deployment timer during schema changes and follow the installed schema-baseline guard procedure. Grant the application role SELECT, INSERT, UPDATE and DELETE on `public.port_propsignal_markets` only. Do not grant schema creation rights. Review the exact release and migration before activation.
6. Restart the service through the approved release process. Open the admin workspace, enter a city and state and select Check market. The first successful sync verifies actual API access. A configured key alone does not establish connectivity.
7. Optional: set `PORT_PROPSIGNAL_POLL=true` in the protected environment and restart. The service checks hourly and refreshes saved markets after 24 hours. At most five markets are saved. Disable the flag to stop polling. No source follows, paid detail reads, exports, alerts or webhooks are created by PORT.

## Limits and interpretation

The API returns only the first 50 property and source records per city. The UI flags more pages when reported. Land and farm posts are public listings and are excluded from PORT's off-market qualification. Title-based intent hints are unverified. Location searches use city and country; the state is an operator hint and must be checked independently. The market summary includes all property types from visible sources. Provider catalog counts may cover more than land. Historical counts reflect snapshots, not closed sales or market value.

Buyer overlap uses current PORT criteria and is provisional. Linking a parcel uses the existing physical screen. It never establishes ownership, off-market status, buildability, price, consent or a buyer offer. No outreach or contract is triggered. Source following and other credit-consuming actions must be reviewed separately in PropSignal. Existing source subscriptions may continue to incur provider charges independently of PORT.

The encrypted snapshot uses PORT's existing record encryption key. Removing a snapshot deletes only that PORT research record. Keep retention and provider terms under review. No raw contact fields or full post descriptions are imported.

## Verification

Run the private release and intelligence validation workflows. Verify the migration privileges, API authentication and an actual city search, then compare results to the provider. Confirm public listings remain excluded and that unknown acreage and identity stay unverified. Polling remains off until explicitly enabled.
