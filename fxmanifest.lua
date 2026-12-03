fx_version 'cerulean'
game 'gta5'
lua54 'yes'
nui_callback_strict_mode 'true'

name 'diesel_crosshair'
author 'Diesel Dev Shack'
description 'Premium standalone crosshair with a custom NUI, weapon profiles, presets, and image crosshairs.'
version '1.0.0'

ui_page 'html/index.html'

shared_scripts {
    'config.lua',
}

client_scripts {
    'client/validate.lua',
    'client/state.lua',
    'client/main.lua',
}

server_scripts {
    'server/main.lua',
}

files {
    'html/index.html',
    'html/css/style.css',
    'html/js/logic.js',
    'html/js/styles.js',
    'html/js/engine.js',
    'html/js/app.js',
    'html/assets/logo.png',
    'html/assets/outfit-400.woff2',
    'html/assets/outfit-500.woff2',
    'html/assets/outfit-700.woff2',
}
