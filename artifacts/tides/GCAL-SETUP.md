# Turning on Google Calendar (production)

On Today, **Connect Google Calendar** opens Google in the same tab. Compass asks for read-only access and uses the primary calendar until the person chooses to include other calendars. Calendar, Plan and Settings use the same connection.

Start from [compass.day](https://compass.day/). Compass starts the request with the current signed-in session and checks a ten-minute browser cookie on return. The browser must come back to the same host. A canceled or incomplete connection leaves any existing grant in place.

---

## 1. Google Cloud — OAuth client + consent screen

1. [console.cloud.google.com](https://console.cloud.google.com) → your project (or create one).
2. **APIs & Services → Enabled APIs → + Enable APIs** → enable **Google Calendar API**.
3. **APIs & Services → Credentials**:
   - If you don't have one: **+ Create Credentials → OAuth client ID → Web application**.
   - Under **Authorized redirect URIs**, add both:
     ```
     https://compass.day/api/integrations/google-cal/callback
     https://workspaceapi-server-production-69e7.up.railway.app/api/integrations/google-cal/callback
     ```
   - Save. Copy the **Client ID** and **Client secret**.
4. **Google Auth Platform** (the console renamed "OAuth consent screen" to this
   — left sidebar has Overview / Branding / **Audience** / Clients / Data
   Access):
   - **Scopes**: it only needs `.../auth/calendar.readonly` (read-only — the app never writes to your calendar).
   - **Audience** tab is where **Publishing status** and **Test users** now
     live. The two states trade off differently:
     - **Testing**: only emails on the **Test users** list can connect, and
       Google **expires refresh tokens after 7 days**, so every tester gets
       silently disconnected weekly. Fine for a couple of people you can
       remind, annoying past that.
     - **Published (unverified)** — *recommended, given beta is ~12 friends/
       clients*: anyone can connect and tokens don't expire, but because
       `calendar.readonly` is a **sensitive scope**, Google shows a
       **"Google hasn't verified this app"** warning until formal
       verification is done. Users click **Advanced → Go to Compass
       (unsafe)** to continue — tell testers to expect this (it's covered in
       TESTER-NOTES.md).
   - **Removing the warning = Google OAuth verification** (days–weeks; only
     worth doing before a wider/public launch, not for this beta): requires a
     **custom domain you own** (have it now — compass.day), a **published
     privacy policy** on that domain (now live at
     [compass.day/privacy](https://compass.day/privacy)), app name/logo, and
     a short justification for calendar access. No third-party security audit
     needed for read-only calendar (that's only for restricted scopes like
     Gmail/Drive) — so verification is realistic whenever it's worth doing,
     just not required to run a friends/clients beta.

> **This is the usual reason "connect" fails silently in prod:** the app is in Testing mode and the person connecting isn't on the Test users list, or the redirect URI doesn't match to the character.

---

## 2. Railway — environment variables

On the `@workspace/api-server` service → **Variables**, set:

```
GOOGLE_CLIENT_ID          = <from step 1>
GOOGLE_CLIENT_SECRET      = <from step 1>
GOOGLE_CAL_REDIRECT_URI   = https://compass.day/api/integrations/google-cal/callback
```

Requests from compass.day use `https://compass.day/api/integrations/google-cal/callback` even if Railway still has an older hostname. For a separate environment, set `GOOGLE_CAL_REDIRECT_URI` to that environment’s callback on its own host. Each URL must match its Google Cloud registration exactly. Redeploy after saving.

---

## 3. Verify

1. Open **Today → Connect Google Calendar**. After approval, Google returns you to Today.
2. Check one event against Google, including its local date and time. **Refresh** reads the calendar again.
3. Expand **Google Calendar**. **Show my other calendars** includes the other calendars checked in Google as context. **Plan around my other calendars** also reserves their busy times. Compass stores this choice on the connection. Events marked free do not block a time.
4. Check that a time already booked is unavailable in the task dialog. With Astrowaves enabled, the visit carries busy intervals without Google event titles.
5. Use **Settings → Google Calendar → Disconnect** to remove the connection from Compass.

If connect bounces back unconnected: check (a) redirect URI matches exactly,
(b) you're a Test user (or the app is Published), (c) the three env vars are set
and the service redeployed.

---

### Other calendars (Apple / Outlook)

Not built as OAuth integrations, and probably not worth it yet. The app already
exposes an **iCal export** (`/api/ical/...`), so the lighter path is "subscribe
to Compass from any calendar app" rather than pulling each provider in. Revisit
only if testers ask for two-way sync.
