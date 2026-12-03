-- Runs the same acceptance checks as the NUI validator, without FiveM.
local root = arg[0]:match('^(.*)[/\\]') or '.'
if root == arg[0] then root = '.' end

local function load(path)
    local chunk, err = loadfile(root .. '/' .. path)
    if not chunk then error(err) end
    chunk()
end

load('../config.lua')
load('../client/validate.lua')

local failures = 0
local function check(name, condition)
    if condition then
        print('ok  ' .. name)
    else
        failures = failures + 1
        print('FAIL ' .. name)
    end
end

local function rejected(url)
    local ok = Crosshair.ValidateImageUrl(url)
    return ok == false
end

local function accepted(url)
    local ok = Crosshair.ValidateImageUrl(url)
    return ok == true
end

check('default size', Crosshair.DefaultCrosshair().size == 11)
check('default outline', Crosshair.DefaultCrosshair().outline == true)
check('clamp size', Crosshair.ValidateCrosshair({ size = 999, style = 'nope' }).size == 24)
check('bad style falls back', Crosshair.ValidateCrosshair({ style = 'nope' }).style == 'classic')
check('short hex', Crosshair.ValidateCrosshair({ color = 'fff' }).color == '#FFFFFF')
check('orange hex', Crosshair.ValidateCrosshair({ color = '#ff6a1a' }).color == '#FF6A1A')
check('bad hex falls back', Crosshair.ValidateCrosshair({ color = 'zzzzzz' }).color == '#FFFFFF')

check('reject http', rejected('http://i.imgur.com/a.png'))
check('reject javascript', rejected('javascript:alert(1)'))
check('reject localhost', rejected('https://localhost/a.png'))
check('reject loopback', rejected('https://127.0.0.1/a.png'))
check('reject private', rejected('https://192.168.0.2/a.png'))
check('reject credentials', rejected('https://user:pass@i.imgur.com/a.png'))
check('reject bmp', rejected('https://evil.example/a.bmp'))
check('accept png', accepted('https://i.imgur.com/abcd.png'))
check('accept fivemanage', accepted('https://r2.fivemanage.com/image/abcDEF123'))
check('accept discord', accepted('https://cdn.discordapp.com/attachments/1/2/cross.png'))

local presets = {}
for i = 1, 50 do
    presets[i] = { name = '<b>Pack ' .. i, crosshair = { style = 'dot', centerDot = true } }
end
local state = Crosshair.ValidateState({
    enabled = false,
    editorTarget = 'rifle',
    previewBg = 'grid',
    favoriteStyles = { 'classic', 'nope', 'classic', 'dot' },
    presets = presets,
    images = {
        { name = 'bad', url = 'http://127.0.0.1/a.png' },
        { name = 'good', url = 'https://i.imgur.com/good.png' },
    },
})

check('state enabled', state.enabled == false)
check('state target', state.editorTarget == 'rifle')
check('state background', state.previewBg == 'grid')
check('favorites cleaned', #state.favoriteStyles == 2 and state.favoriteStyles[1] == 'classic' and state.favoriteStyles[2] == 'dot')
check('preset cap', #state.presets == 40)
check('preset name stripped', state.presets[1].name == 'bPack 1')
check('bad image dropped', #state.images == 1 and state.images[1].url == 'https://i.imgur.com/good.png')
check('profiles exist', state.profiles.melee and state.profiles.melee.style == 'classic')
check('dot preset kept', state.presets[1].crosshair.style == 'dot' and state.presets[1].crosshair.centerDot == true)

if failures > 0 then
    print(failures .. ' failed')
    os.exit(1)
end
print('all lua validation checks passed')
