Crosshair = Crosshair or {}
Crosshair.MenuOpen = false
Crosshair.FocusGuard = 0

local nuiReady = false
local queuedOpen = false
local access = Config.AcePermission == nil or Config.AcePermission == ''
local groupCategory = {}
local loggedGroups = {}
local lastSignature = ''
local rollToken = 0
local rollCache = { weapon = nil, token = -1, style = nil }
local unarmedHash = 0

local function u32(value)
    local number = math.floor(tonumber(value) or 0)
    if number < 0 then number = number + 4294967296 end
    return number % 4294967296
end

local function addGroup(name, category, numeric)
    groupCategory[u32(GetHashKey(name))] = category
    if numeric then groupCategory[u32(numeric)] = category end
end

local function callNative(fn, ...)
    if type(fn) ~= 'function' then return false end
    local ok, result = pcall(fn, ...)
    if not ok then return false end
    return result
end

function Crosshair.HasAccess()
    return access
end

function Crosshair.Meta()
    return {
        version = Config.Version,
        command = Config.Command,
        toggleCommand = Config.ToggleCommand,
        resetCommand = Config.ResetCommand,
        openKey = Config.OpenKey,
        toggleKey = Config.ToggleKey,
    }
end

function Crosshair.Notify(message, kind)
    if not nuiReady then return end
    SendNUIMessage({
        action = 'toast',
        message = message,
        kind = kind or 'info',
    })
end

function Crosshair.BuildGroups()
    unarmedHash = u32(GetHashKey('WEAPON_UNARMED'))
    addGroup('GROUP_PISTOL', 'pistol', 416676503)
    addGroup('GROUP_STUNGUN', 'pistol', 690389602)
    addGroup('GROUP_SMG', 'smg', -957766203)
    addGroup('GROUP_RIFLE', 'rifle', 970310034)
    addGroup('GROUP_MG', 'mg', 1159398588)
    addGroup('GROUP_SHOTGUN', 'shotgun', 860033945)
    addGroup('GROUP_SNIPER', 'sniper', -1212426201)
    addGroup('GROUP_HEAVY', 'heavy', -1569042529)
    addGroup('GROUP_MELEE', 'melee', -728555052)
    addGroup('GROUP_PETROLCAN', 'heavy', 1595662460)
    addGroup('GROUP_FIREEXTINGUISHER', 'heavy', -37788308)
    addGroup('GROUP_UNARMED', 'unarmed', -1609580060)
end

function Crosshair.Pick(weapon)
    local state = Crosshair.State
    if not state.randomEnabled then return nil end
    if rollCache.weapon == weapon and rollCache.token == rollToken and rollCache.style then
        return rollCache.style
    end
    local pool = Config.StyleIds
    if state.randomFavorites and #state.favoriteStyles > 0 then
        pool = state.favoriteStyles
    end
    if #pool < 1 then return nil end
    local style = pool[math.random(1, #pool)]
    rollCache.weapon = weapon
    rollCache.token = rollToken
    rollCache.style = style
    return style
end

local function isAiming()
    local player = PlayerId()
    return IsPlayerFreeAiming(player)
        or IsAimCamActive()
        or IsControlPressed(0, 25)
        or IsDisabledControlPressed(0, 25)
end

local function weaponInfo(ped)
    local weapon = GetSelectedPedWeapon(ped)
    local hash = u32(weapon)
    if hash == 0 or hash == unarmedHash then
        return 'unarmed', hash
    end
    local group = u32(GetWeapontypeGroup(weapon))
    local category = groupCategory[group]
    if not category and Config.Debug and not loggedGroups[group] then
        loggedGroups[group] = true
        print(('[diesel_crosshair] Unmapped weapon group %s'):format(group))
    end
    if category == 'unarmed' then return 'unarmed', hash end
    return category or 'universal', hash
end

function Crosshair.Compute()
    local state = Crosshair.State
    local ped = PlayerPedId()
    if not DoesEntityExist(ped) then
        return false, 'disabled', 'universal', nil, nil
    end
    if not Crosshair.HasAccess() or not state.enabled then
        return false, 'disabled', 'universal', nil, nil
    end
    if callNative(IsPlayerSwitchInProgress) or callNative(NetworkIsInSpectatorMode) then
        return false, 'spectator', 'universal', nil, nil
    end

    local category, weapon = weaponInfo(ped)
    local function hidden(reason)
        return false, reason, category, nil, nil
    end

    if state.hidePaused and IsPauseMenuActive() then return hidden('paused') end
    if state.hideDead and (IsEntityDead(ped) or IsPedFatallyInjured(ped)) then return hidden('dead') end
    if state.hideSwimming and (IsPedSwimming(ped) or IsPedSwimmingUnderWater(ped)) then return hidden('swimming') end
    if state.hideVehicle and IsPedInAnyVehicle(ped, false) then return hidden('vehicle') end
    if state.hideInMenus and callNative(IsNuiFocused) and not Crosshair.MenuOpen and GetGameTimer() > Crosshair.FocusGuard then
        return hidden('menu')
    end
    if state.hideUnarmed and category == 'unarmed' then return hidden('unarmed') end
    if state.showOnlyAiming and not isAiming() then return hidden('aim') end

    local key = 'universal'
    if not state.universal and category ~= 'unarmed' and category ~= 'universal' and state.profiles[category] then
        key = category
    end
    local profile = Crosshair.Copy(state.profiles[key] or state.profiles.universal)
    local rolled = nil
    if state.randomEnabled then
        rolled = Crosshair.Pick(weapon)
        if rolled then
            profile.style = rolled
            profile.imageUrl = ''
            profile.imageId = ''
        end
    end
    return true, '', category, profile, rolled
end

function Crosshair.PushHud(force)
    if not nuiReady then return end
    local show, reason, category, profile, rolled = Crosshair.Compute()
    local signature = table.concat({
        show and '1' or '0',
        tostring(reason or ''),
        tostring(category or ''),
        tostring(rolled or ''),
        show and json.encode(profile) or '',
    }, '|')
    if not force and signature == lastSignature then return end
    lastSignature = signature
    SendNUIMessage({
        action = 'hud',
        show = show,
        reason = reason,
        category = category,
        rolled = rolled,
        crosshair = profile,
    })
end

function Crosshair.Open()
    if not Crosshair.HasAccess() then
        Crosshair.Notify('You cannot open the crosshair menu.', 'error')
        return
    end
    if not nuiReady then
        queuedOpen = true
        return
    end
    Crosshair.MenuOpen = true
    SetNuiFocus(true, true)
    SendNUIMessage({ action = 'open', state = Crosshair.State })
end

function Crosshair.Close()
    Crosshair.FocusGuard = GetGameTimer() + 500
    Crosshair.MenuOpen = false
    SetNuiFocus(false, false)
    if nuiReady then
        SendNUIMessage({ action = 'close' })
    end
    Crosshair.PushHud(true)
end

function Crosshair.Toggle()
    if not Crosshair.HasAccess() then
        Crosshair.Notify('You cannot change the crosshair.', 'error')
        return
    end
    Crosshair.State.enabled = not Crosshair.State.enabled
    Crosshair.State.rev = Crosshair.State.rev + 1
    Crosshair.Write()
    if nuiReady then
        SendNUIMessage({
            action = 'state',
            state = Crosshair.State,
            message = Crosshair.State.enabled and 'Crosshair enabled.' or 'Crosshair disabled.',
            kind = 'success',
        })
    end
    Crosshair.PushHud(true)
end

function Crosshair.Reset()
    if not Crosshair.HasAccess() then
        Crosshair.Notify('You cannot reset the crosshair.', 'error')
        return
    end
    local rev = Crosshair.State.rev + 1
    Crosshair.State = Crosshair.DefaultState()
    Crosshair.State.rev = rev
    rollToken = rollToken + 1
    Crosshair.Write()
    if nuiReady then
        SendNUIMessage({
            action = 'state',
            state = Crosshair.State,
            message = 'Crosshair reset to default.',
            kind = 'success',
        })
    end
    Crosshair.PushHud(true)
end

function Crosshair.Perform(action)
    if action == 'open' then
        Crosshair.Open()
    elseif action == 'toggle' then
        Crosshair.Toggle()
    elseif action == 'reset' then
        Crosshair.Reset()
    end
end

function Crosshair.Request(action)
    if Config.AcePermission and Config.AcePermission ~= '' then
        TriggerServerEvent('diesel_crosshair:request', action)
        return
    end
    Crosshair.Perform(action)
end

RegisterNetEvent('diesel_crosshair:granted', function(action)
    Crosshair.Perform(action)
end)

RegisterNetEvent('diesel_crosshair:denied', function()
    Crosshair.Notify('You cannot use the crosshair menu.', 'error')
end)

RegisterNetEvent('diesel_crosshair:access', function(allowed)
    access = allowed and true or false
    if not access and Crosshair.MenuOpen then
        Crosshair.Close()
    end
    Crosshair.PushHud(true)
end)

RegisterNUICallback('ready', function(_, cb)
    nuiReady = true
    cb({ ok = true, state = Crosshair.State, meta = Crosshair.Meta() })
    Crosshair.PushHud(true)
    if queuedOpen then
        queuedOpen = false
        Crosshair.Open()
    end
end)

RegisterNUICallback('close', function(_, cb)
    Crosshair.FocusGuard = GetGameTimer() + 500
    Crosshair.MenuOpen = false
    SetNuiFocus(false, false)
    cb({ ok = true })
    Crosshair.PushHud(true)
end)

RegisterNUICallback('save', function(data, cb)
    if not Crosshair.HasAccess() then
        cb({ ok = false, error = 'You cannot change the crosshair.' })
        return
    end
    if type(data) ~= 'table' or type(data.state) ~= 'table' then
        cb({ ok = false, error = 'Invalid save.' })
        return
    end
    if tonumber(data.rev) ~= Crosshair.State.rev then
        cb({ ok = false, stale = true, state = Crosshair.State })
        return
    end
    local ok, validated = pcall(Crosshair.ValidateState, data.state)
    if not ok or type(validated) ~= 'table' then
        cb({ ok = false, error = 'Could not save that crosshair.' })
        return
    end
    validated.rev = Crosshair.State.rev
    Crosshair.State = validated
    Crosshair.Write()
    Crosshair.PushHud(true)
    cb({ ok = true, state = Crosshair.State })
end)

RegisterNUICallback('reset', function(_, cb)
    if not Crosshair.HasAccess() then
        cb({ ok = false, error = 'You cannot reset the crosshair.' })
        return
    end
    local rev = Crosshair.State.rev + 1
    Crosshair.State = Crosshair.DefaultState()
    Crosshair.State.rev = rev
    rollToken = rollToken + 1
    Crosshair.Write()
    Crosshair.PushHud(true)
    cb({ ok = true, state = Crosshair.State })
end)

RegisterNUICallback('reroll', function(_, cb)
    if not Crosshair.State.randomEnabled then
        cb({ ok = false, error = 'Turn on random crosshair first.' })
        return
    end
    rollToken = rollToken + 1
    local weapon = u32(GetSelectedPedWeapon(PlayerPedId()))
    local style = Crosshair.Pick(weapon)
    Crosshair.PushHud(true)
    cb({ ok = true, rolled = style })
end)

RegisterCommand(Config.Command, function()
    Crosshair.Request('open')
end, false)

RegisterCommand(Config.ToggleCommand, function()
    Crosshair.Request('toggle')
end, false)

RegisterCommand(Config.ResetCommand, function()
    Crosshair.Request('reset')
end, false)

RegisterKeyMapping(Config.Command, 'Open the crosshair menu', 'keyboard', Config.OpenKey)
if Config.ToggleKey and Config.ToggleKey ~= '' then
    RegisterKeyMapping(Config.ToggleCommand, 'Toggle the crosshair', 'keyboard', Config.ToggleKey)
end

CreateThread(function()
    Crosshair.Load()
    math.randomseed(GetGameTimer() % 2147483646)
    math.random()
    math.random()
    math.random()
    Crosshair.BuildGroups()
    if Config.AcePermission and Config.AcePermission ~= '' then
        access = false
        TriggerServerEvent('diesel_crosshair:hello')
    end
    TriggerEvent('chat:addSuggestion', '/' .. Config.Command, 'Open the crosshair menu')
    TriggerEvent('chat:addSuggestion', '/' .. Config.ToggleCommand, 'Toggle your crosshair on or off')
    TriggerEvent('chat:addSuggestion', '/' .. Config.ResetCommand, 'Reset your crosshair, presets, and images')
end)

CreateThread(function()
    while true do
        local state = Crosshair.State
        local waitMs = Config.TickMs
        if not state.enabled or not Crosshair.HasAccess() then
            waitMs = Config.IdleTickMs
        elseif state.showOnlyAiming then
            waitMs = Config.AimTickMs
        end
        if nuiReady then
            Crosshair.PushHud(false)
        end
        Wait(waitMs)
    end
end)

CreateThread(function()
    while true do
        if Config.HideDefaultReticle and Crosshair.State.enabled and Crosshair.HasAccess() then
            HideHudComponentThisFrame(14)
            Wait(0)
        else
            Wait(Config.IdleTickMs)
        end
    end
end)

AddEventHandler('onResourceStop', function(resource)
    if resource ~= GetCurrentResourceName() then return end
    if Crosshair.MenuOpen then
        SetNuiFocus(false, false)
    end
    TriggerEvent('chat:removeSuggestion', '/' .. Config.Command)
    TriggerEvent('chat:removeSuggestion', '/' .. Config.ToggleCommand)
    TriggerEvent('chat:removeSuggestion', '/' .. Config.ResetCommand)
end)

exports('Open', function()
    Crosshair.Request('open')
end)

exports('Toggle', function()
    Crosshair.Request('toggle')
end)

exports('Reset', function()
    Crosshair.Request('reset')
end)

exports('SetEnabled', function(enabled)
    if not Crosshair.HasAccess() then return false end
    local want = enabled and true or false
    if Crosshair.State.enabled ~= want then
        Crosshair.Toggle()
    end
    return Crosshair.State.enabled
end)

exports('IsEnabled', function()
    return Crosshair.State.enabled and true or false
end)
