package com.hearthlands.game;

import java.util.LinkedHashMap;
import java.util.Map;

/** Room options chosen by the host before the game starts. */
public class Settings {
    public boolean seafarers;
    /** Seafarers scenario id, see {@link MapGen#SCENARIOS}. */
    public String scenario = "newShores";
    public boolean citiesKnights;
    /** Traders &amp; Barbarians scenario: none, rivers, caravans or barbarianAttack (base game only). */
    public String tbScenario = "none";
    public static final java.util.List<String> TB_SCENARIOS = java.util.List.of("none", "rivers", "caravans", "barbarianAttack");
    /** Traders &amp; Barbarians variants. */
    public boolean fishermen, harbormaster, friendlyRobber, eventCards;
    /** 5–6 player special building phase. */
    public boolean specialBuild = true;
    /** 0 = automatic from the chosen expansions. */
    public int vpTarget = 0;
    /** Seconds a player has for a choice (discard, steal…) before the server picks; 0 = only when they are away. */
    public int taskTimeout = 90;
    /** Seconds a trade offer stays open before unanswered players count as declining; 0 = no limit. */
    public int offerTimeout = 30;
    /** Look of the table (a client theme id), chosen by the host for everyone; "" = the client's default. */
    public String theme = "";

    public int defaultTarget() {
        int t = seafarers ? MapGen.scenario(scenario).vp() : switch (tb()) {
            case "caravans", "barbarianAttack" -> 12;
            default -> 10;
        };
        if (citiesKnights) t += 3;
        if (seafarers && citiesKnights) t -= 1;
        if (harbormaster) t += 1;
        return t;
    }

    public int target() { return vpTarget > 0 ? vpTarget : defaultTarget(); }

    /** The active Traders &amp; Barbarians scenario; scenarios are played without Seafarers and Cities &amp; Knights. */
    public String tb() { return seafarers || citiesKnights ? "none" : tbScenario; }

    public static Settings fromJson(Map<String, Object> m) {
        Settings s = new Settings();
        if (m == null) return s;
        s.seafarers = bool(m, "seafarers");
        Object sc = m.get("scenario");
        s.scenario = sc instanceof String id && MapGen.SCENARIOS.containsKey(id) ? id : "newShores";
        s.citiesKnights = bool(m, "citiesKnights");
        Object tbs = m.get("tbScenario");
        s.tbScenario = tbs instanceof String id && TB_SCENARIOS.contains(id) ? id : "none";
        s.fishermen = bool(m, "fishermen");
        s.harbormaster = bool(m, "harbormaster");
        s.friendlyRobber = bool(m, "friendlyRobber");
        s.eventCards = bool(m, "eventCards");
        s.specialBuild = !m.containsKey("specialBuild") || bool(m, "specialBuild");
        Object t = m.get("vpTarget");
        s.vpTarget = t instanceof Number num ? Math.max(0, Math.min(30, num.intValue())) : 0;
        Object tt = m.get("taskTimeout");
        s.taskTimeout = tt instanceof Number num ? Math.max(0, Math.min(600, num.intValue())) : 90;
        Object ot = m.get("offerTimeout");
        s.offerTimeout = ot instanceof Number num ? Math.max(0, Math.min(600, num.intValue())) : 30;
        s.theme = cleanTheme(m.get("theme"));
        return s;
    }

    /** A theme id as the client names it (lower-case letters, digits, dashes), else "" for the default. */
    public static String cleanTheme(Object v) {
        return v instanceof String id && id.matches("[a-z][a-z0-9-]{0,23}") ? id : "";
    }

    private static boolean bool(Map<String, Object> m, String k) { return Boolean.TRUE.equals(m.get(k)); }

    public Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("seafarers", seafarers);
        m.put("scenario", scenario);
        m.put("citiesKnights", citiesKnights);
        m.put("tbScenario", tbScenario);
        m.put("fishermen", fishermen);
        m.put("harbormaster", harbormaster);
        m.put("friendlyRobber", friendlyRobber);
        m.put("eventCards", eventCards);
        m.put("specialBuild", specialBuild);
        m.put("vpTarget", vpTarget);
        m.put("taskTimeout", taskTimeout);
        m.put("offerTimeout", offerTimeout);
        m.put("theme", theme);
        m.put("target", target());
        m.put("defaultTarget", defaultTarget());
        return m;
    }
}
