# Diesel Crosshair

Standalone FiveM crosshair for Miami Shores Roleplay, built by Diesel Dev Shack. Players get a custom menu, 35 built-in styles, full color and shape controls, custom PNG crosshairs, shareable presets, and a different crosshair per weapon category. Nothing here requires ESX, QBCore, Qbox, or a database.

The crosshair is drawn in NUI, so the game script only checks your state a few times a second and sends an update when something actually changes. GTA's default reticle is hidden while the custom crosshair is enabled.

## Install

1. Keep this folder in your server `resources` directory. The folder name is the resource name.
2. Add this line to `server.cfg`:

```
ensure msrp_crosshair
```

3. Restart the server, or run `ensure msrp_crosshair`.

If you rename the folder, change the `ensure` line to match. Saved crosshairs are stored against the resource name, so renaming it later starts players on a fresh save.

## Commands and keys

| Action | Command | Default key |
| --- | --- | --- |
| Open the menu | `/crosshair` | `F6` |
| Turn the crosshair on or off | `/crosshairtoggle` | `F7` |
| Reset crosshair, presets, and images | `/crosshairreset` | none |

Change the command names and default keys in `config.lua`. Players can rebind the keys in GTA under **Settings → Key Bindings → FiveM**. The menu also closes with `Esc` or a click on the backdrop.

## What players can do

- Pick from 35 styles: classic, dot, circle, Valorant-style, CS-style, diamond, square, X, burst, sniper, brackets, and more.
- Search the library and filter by category or favorites.
- Change size, thickness, spacing, length, rotation, and opacity while the preview updates.
- Set the color with the picker, a hex field, RGB fields, or the swatches. Outline, line, shape, and dot colors can be split apart.
- Turn on a center dot, outline, glow, and shadow.
- Save transparent PNG, WEBP, GIF, or JPG crosshairs from an `https://` link, including FiveManage links that do not show a file extension. Imgur, Postimg, and Discord CDN links are accepted too.
- Save, load, rename, duplicate, favorite, and delete presets.
- Import and export JSON to share a preset or a whole pack.
- Use one universal crosshair, or a separate crosshair for pistols, SMGs, rifles, shotguns, snipers, machine guns, heavy weapons, and melee.
- Hide the crosshair while driving, swimming, dead, paused, unarmed, or while another menu is open.
- Show it only while aiming.
- Let the script pick a random built-in style when the weapon changes, optionally from favorites only.

## Settings that stick

The client saves the full menu state with FiveM KVP (`diesel_crosshair_state_v1`). It is stored on that player's machine for this resource and is loaded again when they reconnect or the resource restarts. It does not follow them to another computer. Use **Presets → Export all** for that.

`/crosshairreset` and **Settings → Reset everything** restore the factory crosshair and delete presets, images, and favorites. **Customize → Reset this crosshair** only resets the profile you are editing.

## Config

`config.lua` holds the commands, keys, ace permission, tick rates, and the list of allowed image hosts. Leave `Config.AcePermission` empty so every player can use it.

To limit it to a group:

```lua
Config.AcePermission = 'diesel.crosshair'
```

```
add_ace group.donator diesel.crosshair allow
add_principal identifier.license:xxxxxxxx group.donator
```

`Config.Debug = true` prints weapon groups that are not mapped to a category. Unmapped weapons use the universal crosshair.

## Share format

A single preset looks like this:

```json
{
  "format": "diesel_crosshair",
  "version": 1,
  "preset": {
    "name": "Orange classic",
    "crosshair": { "style": "classic", "color": "#FF6A1A" }
  }
}
```

**Export all** also includes behavior settings and saved images. On import, invalid entries are skipped and the player is told how many were kept. Only `https://` image URLs survive validation. `http://`, `javascript:`, localhost, and private network addresses are rejected.

## Images

Paste a direct link. The menu tries to load it before saving. Hosts that block hotlinking, or links that expire (some Discord links), will fail that check. A transparent PNG on FiveManage is the most reliable option.

The game client never downloads the image onto the server. The player's NUI loads it.

## Other resources

```lua
exports['msrp_crosshair']:Open()
exports['msrp_crosshair']:Toggle()
exports['msrp_crosshair']:Reset()
exports['msrp_crosshair']:SetEnabled(true)
local enabled = exports['msrp_crosshair']:IsEnabled()
```

Use your real resource folder name if it is not `msrp_crosshair`.

## Performance

- Shape checks run every 150ms, or every 50ms while "show only while aiming" is on. They sleep longer while the crosshair is disabled.
- The NUI is updated only when visibility or the visible crosshair changes.
- The default GTA reticle is hidden once per frame only while this crosshair is enabled.
- NUI callbacks are registered in strict mode, so other resources cannot call them.

## Files

```
fxmanifest.lua
config.lua
client/validate.lua
client/state.lua
client/main.lua
server/main.lua
html/index.html
html/css/style.css
html/js/logic.js
html/js/styles.js
html/js/engine.js
html/js/app.js
html/assets/
```

The UI uses Outfit, which is included under the SIL Open Font License.

## Troubleshooting

- **Menu does not open.** Confirm the resource name in `server.cfg` matches the folder, then check the server console for a start error.
- **Old menu is stuck on screen.** Players can clear the FiveM cache, or you can restart the resource. Closing with `Esc` releases NUI focus.
- **Custom image never appears.** The link must be public HTTPS. Run the add button again after the host finishes uploading. Expired Discord links need to be replaced.
- **Two crosshairs.** Leave `Config.HideDefaultReticle` on, and do not run a second crosshair resource.
- **Ace permission locks everyone out.** An empty `Config.AcePermission` means everyone is allowed. A typo in the ace name denies the menu until the server grants it.
