# The demo on Steam

One command packages the demo for the Mac and Windows and uploads both to the demo's own Steam
app, live on a beta branch:

```bash
STEAM_ACCOUNT=<account> npm run demo:upload --prefix web
```

Before it works the first time, the settings below are entered in Steamworks by hand, once. The
menu names are as Steamworks had them on 2027-01-02.

## What to enter in Steamworks

### 1. Create the demo's app

1. Open the **full game's** app landing page and choose **All associated packages, DLC, demos and
   tools**, then **Add Demo**. The demo gets an App ID of its own.
2. In the demo's app admin, under **General Application Settings**, check that the application type
   is **Demo** and that the full game's App ID is entered as its base game.
3. On the same page, under **Supported Operating Systems**, tick **Windows** and **macOS** with
   **64 Bit Binaries Included**. Leave **App Bundles Are Notarized** unticked: the Mac copy is not
   notarized. Valve asks for notarization of new Mac apps, so check that it starts on a Mac (below).

### 2. Add the two depots

1. In the demo's app admin, open **SteamPipe → Depots**. A default depot may already be there:
   rename it `Demo Windows`, and set its operating system to **Windows**.
2. **Add New Depot**, name it `Demo Mac`, and set its operating system to **macOS**.
3. Leave both languages at **All languages**. **Save Changes**, and note the two depot IDs.

### 3. Say how it starts

Under **Installation → General Installation**:

1. Keep the install folder Steam suggests, or name it `Tales of Twinmoor Demo`.
2. Add two launch options:

   | Executable | Operating system |
   |---|---|
   | `Tales of Twinmoor Demo.exe` | Windows |
   | `Tales of Twinmoor Demo.app` | macOS |

### 4. Put the depots in the demo's packages

On the demo's **Associated Packages & DLC** page (also reached from **All associated packages, DLC,
demos and tools**), open each of the demo's packages, including the **Developer Comp** package,
and add both depots (**Depots Included → Add/Remove Depots**). A depot that is in no package of
yours cannot be uploaded or downloaded. Do not add the demo to the full game's packages.

### 5. Make the branch

Under **SteamPipe → Builds**, choose **Create new app branch** and name it `beta` (or the name you
put in `steam/demo.json`; no spaces). A password is optional.

### 6. Publish

Open the **Publish** page and publish the changes. Nothing above takes effect until then.

Steam Cloud and achievements are not set up for the demo.

## Once on your Mac

1. Fill in [`steam/demo.json`](../steam/demo.json) and commit it. None of the numbers is secret.

   | Field | Value |
   |---|---|
   | `appId` | the demo's App ID |
   | `fullGameAppId` | the full game's App ID |
   | `windowsDepotId` | the `Demo Windows` depot ID |
   | `macDepotId` | the `Demo Mac` depot ID |
   | `branch` | the beta branch; `beta` unless you named it otherwise |

2. Install `steamcmd`. It is in the Steamworks SDK, at
   `tools/ContentBuilder/builder_osx/steamcmd.sh`; in that folder run `chmod +x steamcmd steamcmd.sh`.
   If `steamcmd` is not on your path, give its full path:
   `STEAMCMD=/path/to/sdk/tools/ContentBuilder/builder_osx/steamcmd.sh`.
3. The account in `STEAM_ACCOUNT` needs the **Edit App Metadata** and **Publish App Changes To
   Steam** permissions for the demo. The first time, `steamcmd` asks for its password and a Steam
   Guard code, and remembers them.

## Uploading

Run the command at the top from a Mac. It signs in, packages both demos with the App IDs from
`steam/demo.json` (which takes a while), and uploads them. When it is done, look under **SteamPipe →
Builds**: the new build, named `Tales of Twinmoor Demo <version> (<commit>)`, should be live on the
branch. If it is not, the text `steamcmd` printed says why; `status = 6` usually means the account
lacks a permission, or `steamcmd` could not find the packaged files.

The upload never sets Steam's **default** branch, the one players get. To release a build, set it
live on **default** by hand under **SteamPipe → Builds**. Once the demo is released, Steam asks
the account for a phone number or the Steam Mobile App to confirm that.

At release, the demo is also linked from the full game's store page: in the full game's store admin,
**Special Settings → Associated Demos**. The upload does not need it.

## Checking it

In the Steam client, signed in to an account that owns the demo (your Steamworks account does),
right-click **Tales of Twinmoor Demo → Properties → Game Versions & Betas** and choose the branch.
Install it and start it, once on a Mac and once on Windows: the title says *Demo*, and the last
page's button opens the full game's store page.
