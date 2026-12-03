local lastRequest = {}

local function permitted(src)
    if not Config.AcePermission or Config.AcePermission == '' then
        return true
    end
    return IsPlayerAceAllowed(src, Config.AcePermission)
end

RegisterNetEvent('diesel_crosshair:hello', function()
    TriggerClientEvent('diesel_crosshair:access', source, permitted(source))
end)

RegisterNetEvent('diesel_crosshair:request', function(action)
    local src = source
    if action ~= 'open' and action ~= 'toggle' and action ~= 'reset' then
        return
    end
    local now = GetGameTimer()
    local previous = lastRequest[src]
    if previous and now - previous < 200 then
        return
    end
    lastRequest[src] = now
    if not permitted(src) then
        TriggerClientEvent('diesel_crosshair:denied', src)
        return
    end
    TriggerClientEvent('diesel_crosshair:granted', src, action)
end)

AddEventHandler('playerDropped', function()
    lastRequest[source] = nil
end)

AddEventHandler('onResourceStart', function(resource)
    if resource ~= GetCurrentResourceName() then return end
    print(('[diesel_crosshair] v%s started. Commands: /%s, /%s, /%s'):format(
        Config.Version,
        Config.Command,
        Config.ToggleCommand,
        Config.ResetCommand
    ))
end)
