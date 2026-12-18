"""Send the build this run uploaded to the TestFlight "Friends beta" group.

Builds go to the internal group on their own, but external testers only ever see builds added to their
group, so without this step friends stay on whatever build was last added by hand. Apple checks each new
build again (usually within minutes once the first one passed beta review).

Needs ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 and BUILD_NUMBER in the environment.
"""
import json, os, sys, time, urllib.request, urllib.error
import jwt  # PyJWT, with cryptography for ES256

APP_ID = "6843087459"
GROUP = "Friends beta"
API = "https://api.appstoreconnect.apple.com/v1"


def token():
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"},
                      os.environ["ASC_KEY_P8"], algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return r.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def main():
    number = os.environ["BUILD_NUMBER"]
    build = None
    # Processing usually takes 5 to 20 minutes after the upload finishes.
    for _ in range(80):
        st, r = call("GET", f"/builds?filter[app]={APP_ID}&filter[version]={number}&limit=1")
        rows = r.get("data") or []
        if rows and rows[0]["attributes"].get("processingState") == "VALID":
            build = rows[0]["id"]; break
        if rows and rows[0]["attributes"].get("processingState") in ("FAILED", "INVALID"):
            sys.exit(f"build {number} failed processing")
        time.sleep(30)
    if not build:
        sys.exit(f"build {number} was not ready after 40 minutes; add it to {GROUP} by hand")
    st, r = call("GET", f"/betaGroups?filter[app]={APP_ID}&filter[name]={urllib.request.quote(GROUP)}")
    groups = r.get("data") or []
    if not groups:
        sys.exit(f"no TestFlight group named {GROUP}")
    st, r = call("POST", f"/betaGroups/{groups[0]['id']}/relationships/builds", {"data": [{"type": "builds", "id": build}]})
    print("added to group:", st)
    if st >= 300:
        sys.exit(json.dumps(r)[:500])
    st, r = call("POST", "/betaAppReviewSubmissions", {"data": {"type": "betaAppReviewSubmissions",
                 "relationships": {"build": {"data": {"type": "builds", "id": build}}}}})
    # 409 means it needs no review or is already submitted; either way friends get it once Apple clears it.
    print("beta review:", st, "" if st < 300 else json.dumps(r.get("errors", ""))[:300])


if __name__ == "__main__":
    main()
