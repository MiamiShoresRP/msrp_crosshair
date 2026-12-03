Crosshair = Crosshair or {}

local styleSet = {}
for _, id in ipairs(Config.StyleIds) do
    styleSet[id] = true
end

local targetSet = {}
for _, id in ipairs(Config.Targets) do
    targetSet[id] = true
end

local pageSet = {}
for _, id in ipairs(Config.Pages) do
    pageSet[id] = true
end

local function clamp(value, minValue, maxValue, fallback)
    local number = tonumber(value)
    if not number or number ~= number or number == math.huge or number == -math.huge then
        return fallback
    end
    if number < minValue then return minValue end
    if number > maxValue then return maxValue end
    return number
end

local function round(value, places)
    local mult = 10 ^ places
    return math.floor(value * mult + 0.5) / mult
end

local function asBool(value, fallback)
    if type(value) == 'boolean' then return value end
    return fallback
end

local function trim(value)
    return (value:gsub('^%s+', ''):gsub('%s+$', ''))
end

function Crosshair.SanitizeName(name, fallback)
    if type(name) ~= 'string' then return fallback end
    name = name:gsub('[%c]', ''):gsub('[<>]', '')
    name = trim(name)
    if #name > Config.MaxNameLength then
        name = name:sub(1, Config.MaxNameLength)
    end
    if name == '' then return fallback end
    return name
end

function Crosshair.NormalizeHex(value, fallback)
    if type(value) ~= 'string' then return fallback end
    local hex = value:gsub('^#', ''):gsub('%s', ''):lower()
    if hex:match('^[0-9a-f][0-9a-f][0-9a-f]$') then
        hex = hex:sub(1, 1) .. hex:sub(1, 1)
            .. hex:sub(2, 2) .. hex:sub(2, 2)
            .. hex:sub(3, 3) .. hex:sub(3, 3)
    end
    if not hex:match('^[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]$') then
        return fallback
    end
    return '#' .. hex:upper()
end

local function isTrustedHost(host)
    for _, name in ipairs(Config.TrustedHosts) do
        if host == name or host:sub(-#name - 1) == '.' .. name then
            return true
        end
    end
    return false
end

local function isBlockedHost(host)
    host = host:lower()
    if host == 'localhost' or host == '0.0.0.0' or host == '::1' or host == '::' then
        return true
    end
    if host:sub(-6) == '.local' or host:sub(-10) == '.localhost' then
        return true
    end
    local a, b, c, d = host:match('^(%d+)%.(%d+)%.(%d+)%.(%d+)$')
    if not a then return false end
    a, b, c, d = tonumber(a), tonumber(b), tonumber(c), tonumber(d)
    if not a or a > 255 or b > 255 or c > 255 or d > 255 then return true end
    if a == 0 or a == 10 or a == 127 then return true end
    if a == 169 and b == 254 then return true end
    if a == 192 and b == 168 then return true end
    if a == 172 and b >= 16 and b <= 31 then return true end
    if a == 100 and b >= 64 and b <= 127 then return true end
    return false
end

function Crosshair.ValidateImageUrl(input)
    if type(input) ~= 'string' then
        return false, 'Enter an image URL.'
    end
    local url = trim(input)
    if url == '' then return false, 'Enter an image URL.' end
    if #url > Config.MaxUrlLength then return false, 'That URL is too long.' end
    if url:find('%s') then return false, 'The URL cannot contain spaces.' end
    if url:lower():sub(1, 8) ~= 'https://' then
        return false, 'Only HTTPS image links are allowed.'
    end
    local rest = url:sub(9)
    local authority = rest:match('^([^/%?#]+)')
    if not authority or authority == '' then
        return false, 'That URL is not valid.'
    end
    if authority:find('@', 1, true) then
        return false, 'Links with a username or password are blocked.'
    end
    if authority:sub(1, 1) == '[' then
        return false, 'That URL is not valid.'
    end
    local host = authority:gsub(':%d+$', ''):lower()
    if host == '' or isBlockedHost(host) then
        return false, 'Local and private addresses are blocked.'
    end
    local path = (rest:match('^[^/%?#]+([^%?#]*)') or ''):lower()
    local ext = path:match('%.([a-z0-9]+)$')
    if not Config.ImageExtensions[ext] and not isTrustedHost(host) then
        return false, 'Use a direct PNG, WEBP, GIF, or JPG link, or a FiveManage, Imgur, Postimg, or Discord CDN link.'
    end
    return true, url
end

function Crosshair.DefaultCrosshair()
    return {
        style = 'classic',
        size = 11,
        thickness = 2,
        gap = 4,
        length = 9,
        rotation = 0,
        opacity = 1,
        color = '#FFFFFF',
        useSeparateColors = false,
        colorArms = '#FFFFFF',
        colorShape = '#FFFFFF',
        colorDot = '#FF6A1A',
        colorOutline = '#0B0B0D',
        centerDot = false,
        dotSize = 3,
        outline = true,
        outlineThickness = 1,
        glow = false,
        glowStrength = 10,
        shadow = false,
        shadowStrength = 6,
        imageUrl = '',
        imageId = '',
        imageSize = 64,
    }
end

function Crosshair.ValidateCrosshair(input)
    local base = Crosshair.DefaultCrosshair()
    local source = type(input) == 'table' and input or {}
    local style = type(source.style) == 'string' and source.style or base.style
    if style ~= 'image' and not styleSet[style] then
        style = base.style
    end

    local crosshair = {
        style = style,
        size = round(clamp(source.size, 4, 24, base.size), 2),
        thickness = round(clamp(source.thickness, 1, 12, base.thickness), 2),
        gap = round(clamp(source.gap, 0, 30, base.gap), 2),
        length = round(clamp(source.length, 1, 40, base.length), 2),
        rotation = round(clamp(source.rotation, 0, 360, base.rotation), 1),
        opacity = round(clamp(source.opacity, 0, 1, base.opacity), 3),
        color = Crosshair.NormalizeHex(source.color, base.color),
        useSeparateColors = asBool(source.useSeparateColors, base.useSeparateColors),
        colorArms = Crosshair.NormalizeHex(source.colorArms, base.colorArms),
        colorShape = Crosshair.NormalizeHex(source.colorShape, base.colorShape),
        colorDot = Crosshair.NormalizeHex(source.colorDot, base.colorDot),
        colorOutline = Crosshair.NormalizeHex(source.colorOutline, base.colorOutline),
        centerDot = asBool(source.centerDot, base.centerDot),
        dotSize = round(clamp(source.dotSize, 1, 16, base.dotSize), 2),
        outline = asBool(source.outline, base.outline),
        outlineThickness = round(clamp(source.outlineThickness, 1, 8, base.outlineThickness), 2),
        glow = asBool(source.glow, base.glow),
        glowStrength = round(clamp(source.glowStrength, 1, 30, base.glowStrength), 1),
        shadow = asBool(source.shadow, base.shadow),
        shadowStrength = round(clamp(source.shadowStrength, 1, 24, base.shadowStrength), 1),
        imageUrl = '',
        imageId = '',
        imageSize = round(clamp(source.imageSize, 12, 180, base.imageSize), 1),
    }

    if style == 'image' then
        local ok, url = Crosshair.ValidateImageUrl(type(source.imageUrl) == 'string' and source.imageUrl or '')
        if not ok then
            crosshair.style = base.style
        else
            crosshair.imageUrl = url
            if type(source.imageId) == 'string' and source.imageId:match('^[a-z0-9]+$') and #source.imageId >= 4 and #source.imageId <= 24 then
                crosshair.imageId = source.imageId
            end
        end
    end

    return crosshair
end

function Crosshair.ValidateImage(input)
    local source = type(input) == 'table' and input or {}
    local ok, urlOrError = Crosshair.ValidateImageUrl(source.url)
    if not ok then return false, urlOrError end
    local now = os.time()
    local id = type(source.id) == 'string' and source.id or ''
    if not id:match('^[a-z0-9]+$') or #id < 4 or #id > 24 then
        id = ('img%010d'):format(now % 10000000000)
    end
    return true, {
        id = id,
        name = Crosshair.SanitizeName(source.name, 'Custom image'),
        url = urlOrError,
        size = round(clamp(source.size, 12, 180, 64), 1),
        rotation = round(clamp(source.rotation, 0, 360, 0), 1),
        opacity = round(clamp(source.opacity, 0, 1, 1), 3),
        favorite = asBool(source.favorite, false),
        createdAt = math.floor(clamp(source.createdAt, 0, 4000000000, now)),
    }
end

function Crosshair.DefaultState()
    local profiles = {}
    for _, target in ipairs(Config.Targets) do
        profiles[target] = Crosshair.DefaultCrosshair()
    end
    return {
        version = 1,
        rev = 1,
        enabled = true,
        universal = true,
        showOnlyAiming = false,
        hideVehicle = true,
        hideSwimming = true,
        hideDead = true,
        hidePaused = true,
        hideUnarmed = true,
        hideInMenus = true,
        randomEnabled = false,
        randomFavorites = false,
        editorTarget = 'universal',
        lastPage = 'dashboard',
        previewBg = 'dark',
        favoriteStyles = {},
        activePresetId = '',
        profiles = profiles,
        presets = {},
        images = {},
    }
end

function Crosshair.ValidateState(input)
    local base = Crosshair.DefaultState()
    local source = type(input) == 'table' and input or {}
    local state = {
        version = 1,
        rev = math.floor(clamp(source.rev, 1, 1000000000000, 1)),
        enabled = asBool(source.enabled, base.enabled),
        universal = asBool(source.universal, base.universal),
        showOnlyAiming = asBool(source.showOnlyAiming, base.showOnlyAiming),
        hideVehicle = asBool(source.hideVehicle, base.hideVehicle),
        hideSwimming = asBool(source.hideSwimming, base.hideSwimming),
        hideDead = asBool(source.hideDead, base.hideDead),
        hidePaused = asBool(source.hidePaused, base.hidePaused),
        hideUnarmed = asBool(source.hideUnarmed, base.hideUnarmed),
        hideInMenus = asBool(source.hideInMenus, base.hideInMenus),
        randomEnabled = asBool(source.randomEnabled, base.randomEnabled),
        randomFavorites = asBool(source.randomFavorites, base.randomFavorites),
        editorTarget = targetSet[source.editorTarget] and source.editorTarget or 'universal',
        lastPage = pageSet[source.lastPage] and source.lastPage or 'dashboard',
        previewBg = Config.PreviewBackgrounds[source.previewBg] and source.previewBg or 'dark',
        favoriteStyles = {},
        activePresetId = '',
        profiles = {},
        presets = {},
        images = {},
    }

    local profiles = type(source.profiles) == 'table' and source.profiles or {}
    for _, target in ipairs(Config.Targets) do
        state.profiles[target] = Crosshair.ValidateCrosshair(profiles[target])
    end

    local seenStyles = {}
    if type(source.favoriteStyles) == 'table' then
        for _, id in ipairs(source.favoriteStyles) do
            if type(id) == 'string' and styleSet[id] and not seenStyles[id] and #state.favoriteStyles < 40 then
                seenStyles[id] = true
                state.favoriteStyles[#state.favoriteStyles + 1] = id
            end
        end
    end

    local presetIds = {}
    if type(source.presets) == 'table' then
        for _, preset in ipairs(source.presets) do
            if #state.presets >= Config.MaxPresets then break end
            if type(preset) == 'table' then
                local now = os.time()
                local id = type(preset.id) == 'string' and preset.id or ''
                if not id:match('^[a-z0-9]+$') or #id < 4 or #id > 24 or presetIds[id] then
                    id = ('p%08d%s'):format(now % 100000000, tostring(#state.presets + 1))
                    id = id:gsub('[^a-z0-9]', ''):sub(1, 24)
                end
                if not presetIds[id] then
                    presetIds[id] = true
                    state.presets[#state.presets + 1] = {
                        id = id,
                        name = Crosshair.SanitizeName(preset.name, 'Shared crosshair'),
                        favorite = asBool(preset.favorite, false),
                        createdAt = math.floor(clamp(preset.createdAt, 0, 4000000000, now)),
                        updatedAt = math.floor(clamp(preset.updatedAt, 0, 4000000000, now)),
                        crosshair = Crosshair.ValidateCrosshair(preset.crosshair or preset),
                    }
                end
            end
        end
    end

    if type(source.activePresetId) == 'string' and presetIds[source.activePresetId] then
        state.activePresetId = source.activePresetId
    end

    local imageIds = {}
    local imageUrls = {}
    if type(source.images) == 'table' then
        for _, image in ipairs(source.images) do
            if #state.images >= Config.MaxImages then break end
            local ok, record = Crosshair.ValidateImage(image)
            if ok and not imageUrls[record.url] then
                if imageIds[record.id] then
                    record.id = ('img%02d%08d'):format(#state.images + 1, os.time() % 100000000):sub(1, 24)
                end
                if not imageIds[record.id] then
                    imageUrls[record.url] = true
                    imageIds[record.id] = true
                    state.images[#state.images + 1] = record
                end
            end
        end
    end

    for _, target in ipairs(Config.Targets) do
        local profile = state.profiles[target]
        if profile.imageId ~= '' and not imageIds[profile.imageId] then
            profile.imageId = ''
            for _, image in ipairs(state.images) do
                if image.url == profile.imageUrl then
                    profile.imageId = image.id
                    break
                end
            end
        end
    end

    return state
end

function Crosshair.Copy(value)
    if type(value) ~= 'table' then return value end
    local out = {}
    for key, item in pairs(value) do
        out[Crosshair.Copy(key)] = Crosshair.Copy(item)
    end
    return out
end
