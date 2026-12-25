package com.hearthlands.bot;

/** How well a computer player plays. */
public enum Level {
    EASY("easy"), NORMAL("normal");

    /** The name used in messages and in the room's stored events. */
    public final String id;

    Level(String id) { this.id = id; }

    /** The level with this name, or null. */
    public static Level of(Object id) {
        for (Level l : values()) if (l.id.equals(id)) return l;
        return null;
    }
}
