# World Game GA4 setup

## Collect public page views

1. In [Google Analytics](https://analytics.google.com/), create or select the World Game property. In Admin > Data streams, add a Web stream for https://worldgame.in or open the existing stream.
2. Copy the stream Measurement ID beginning with G-. Under Enhanced measurement > Settings > Page views > Show advanced settings, disable page changes based on browser history events. World Game sends its own page_view when the public route changes. Avoid adding another Google tag for the same stream.
3. After deploying the app, open World Game Admin > Settings > Integrations. Confirm the default G-V7FQSL5REQ or enter your own stream ID and save. Clear this field and save to disable the tag on subsequent page loads.
4. Open a new private window without an ad blocker. Accept All, open a story and check Reports > Realtime in Google Analytics. Choosing Necessary Only keeps GA4 disabled. GA4 is the only visitor analytics source. No local visit events are recorded.

## Show Google reports in World Game Admin

1. Copy the numeric Property ID from Google Analytics Admin > Property details. This differs from the Measurement ID and Stream ID.
2. In [Google Cloud](https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com) select a project and enable Google Analytics Data API. In IAM & Admin > Service Accounts create a dedicated service account. It needs no project-wide administrator role.
3. In Analytics Admin > Property access management, add the service account email with Viewer access to that property.
4. For this VPS deployment, create a JSON key in the service account Keys tab if permitted by your organization. Transfer it privately outside the repo and web root, readable only by the backend service user. Do not paste the JSON in chat or upload it to GitHub.
5. Add these entries to the VPS backend .env using the real property ID and absolute file path.

```dotenv
GA4_PROPERTY_ID=569568216
GOOGLE_APPLICATION_CREDENTIALS=/etc/worldgames/ga4-reader.json
```

6. Restart the backend service (default command is `sudo systemctl restart worldgames`). Open Admin > Analytics and press Refresh. The realtime metric is independent of the selected reporting period. For access errors, verify property membership, the numeric ID, API enablement and file permissions.

## Crawler policy

The default blocks recognized crawlers, including search engines. To permit Googlebot, Bingbot, DuckDuckBot, Applebot and YandexBot, enable Allow major search crawlers in Settings > Integrations and save. AI crawlers remain blocked. Inspect /robots.txt and test the public homepage with a normal browser and a crawler user agent after deployment.

The deployment script rebuilds the frontend and restarts the backend. It does not install nginx.conf. If Nginx caches assets or articles, merge the crawler_request map into its http block and the proxy_cache_bypass and proxy_no_cache directives into the corresponding cached locations. Validate with `sudo nginx -t` before `sudo systemctl reload nginx`. Apply equivalent cache bypass rules at any upstream CDN. User-agent filtering cannot identify every disguised client.
