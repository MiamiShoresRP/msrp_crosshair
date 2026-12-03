Crosshair = Crosshair or {}
Crosshair.State = Crosshair.DefaultState()

function Crosshair.Load()
    local raw = GetResourceKvpString(Config.KvpKey)
    if not raw or raw == '' then
        Crosshair.State = Crosshair.DefaultState()
        return
    end
    local ok, decoded = pcall(json.decode, raw)
    if not ok or type(decoded) ~= 'table' then
        print('[diesel_crosshair] Saved crosshair could not be read. Using the default.')
        Crosshair.State = Crosshair.DefaultState()
        return
    end
    Crosshair.State = Crosshair.ValidateState(decoded)
end

function Crosshair.Write()
    local ok, payload = pcall(json.encode, Crosshair.State)
    if not ok or type(payload) ~= 'string' then
        print('[diesel_crosshair] Could not save the crosshair.')
        return false
    end
    SetResourceKvp(Config.KvpKey, payload)
    return true
end
