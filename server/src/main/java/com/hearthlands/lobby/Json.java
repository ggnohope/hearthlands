package com.hearthlands.lobby;

import tools.jackson.databind.json.JsonMapper;

import java.util.Map;

/** JSON for socket messages and saved rooms: plain maps, lists, strings, numbers and booleans. */
public final class Json {
    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    private Json() {}

    public static String write(Object value) {
        return MAPPER.writeValueAsString(value);
    }

    /** Throws an unchecked Jackson exception when the text is not a JSON object. */
    @SuppressWarnings("unchecked")
    public static Map<String, Object> parseObject(String text) {
        return MAPPER.readValue(text, Map.class);
    }
}
