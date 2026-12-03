Config = {}

Config.Version = '1.0.0'
Config.KvpKey = 'diesel_crosshair_state_v1'

-- Chat commands. The resource folder name does not change these.
Config.Command = 'crosshair'
Config.ToggleCommand = 'crosshairtoggle'
Config.ResetCommand = 'crosshairreset'

-- Default keys. Players can rebind them in GTA Settings > Key Bindings > FiveM.
Config.OpenKey = 'F6'
Config.ToggleKey = 'F7'

-- Leave empty so everyone can use the crosshair.
-- Example: Config.AcePermission = 'diesel.crosshair'
Config.AcePermission = ''

-- How often the client checks whether the crosshair should be on screen.
Config.TickMs = 150
Config.AimTickMs = 50
Config.IdleTickMs = 500

-- Hide GTA's own reticle while this crosshair is enabled.
Config.HideDefaultReticle = true

-- Prints unmapped weapon groups to the F8 console.
Config.Debug = false

Config.MaxPresets = 40
Config.MaxImages = 24
Config.MaxNameLength = 32
Config.MaxUrlLength = 512
Config.MaxImportBytes = 100000

Config.Targets = {
    'universal',
    'pistol',
    'smg',
    'rifle',
    'shotgun',
    'sniper',
    'mg',
    'heavy',
    'melee',
}

-- Keep this list identical to html/js/styles.js. The browser tests compare them.
Config.StyleIds = {
    'classic',
    'classic-dot',
    'wide-gap',
    'plus-bold',
    'precision',
    'tactical-t',
    'split',
    'endcaps',
    'dot',
    'four-dots',
    'ring-dot',
    'cs-dot',
    'cs-classic',
    'valorant',
    'valorant-dot',
    'sniper',
    'box-cross',
    'circle',
    'circle-dot',
    'double-ring',
    'arc-notch',
    'cross-circle',
    'diamond',
    'diamond-outline',
    'square',
    'square-outline',
    'triangle',
    'hexagon',
    'star',
    'x-cross',
    'x-dot',
    'burst',
    'brackets',
    'corners',
    'chevron',
}

Config.Pages = {
    'dashboard',
    'library',
    'customize',
    'images',
    'presets',
    'settings',
}

Config.PreviewBackgrounds = {
    dark = true,
    light = true,
    grid = true,
}

Config.ImageExtensions = {
    png = true,
    webp = true,
    gif = true,
    jpg = true,
    jpeg = true,
}

-- Direct image links on these hosts are allowed even when the path has no file extension.
-- FiveManage links commonly look like https://r2.fivemanage.com/image/<id>
Config.TrustedHosts = {
    'r2.fivemanage.com',
    'fivemanage.com',
    'i.imgur.com',
    'imgur.com',
    'cdn.discordapp.com',
    'media.discordapp.net',
    'i.ibb.co',
    'ibb.co',
    'i.postimg.cc',
    'postimg.cc',
    'res.cloudinary.com',
}
