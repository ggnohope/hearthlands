package com.hearthlands.tutorial;

import java.util.*;

/**
 * The tutorial catalog: modes in teaching order, each with its lessons. To add a lesson, write it in
 * one of the *Lessons classes (or a new one) and list it in {@link #all()}.
 */
public final class Lessons {
    public record Mode(String id, Text title, Text summary) {}

    public static final List<Mode> MODES = List.of(
            new Mode("base", Text.of("Luật cơ bản", "The basics"),
                    Text.of("Đảo, tài nguyên, xây dựng, trộm, giao thương, thẻ phát triển và cách thắng.",
                            "The island, resources, building, the robber, trading, development cards and winning.")),
            new Mode("big", Text.of("Bàn 5–6 người", "5–6 players"),
                    Text.of("Bàn rộng hơn và lượt xây đặc biệt.", "A bigger island and the special building phase.")),
            new Mode("sea", Text.of("Biển & đảo", "Seas & islands"),
                    Text.of("Thuyền, đảo mới, cướp biển, mỏ vàng và các kịch bản.",
                            "Ships, new islands, the pirate, gold fields and the scenarios.")),
            new Mode("ck", Text.of("Hiệp sĩ & man rợ", "Knights & barbarians"),
                    Text.of("Hàng hoá, nâng cấp thành phố, hiệp sĩ, tàu man rợ và thẻ tiến bộ.",
                            "Commodities, city improvements, knights, the barbarian ship and progress cards.")),
            new Mode("tbv", Text.of("Thương nhân: biến thể", "Traders: variants"),
                    Text.of("Ngư dân, trưởng cảng, tên trộm tử tế và thẻ sự kiện.",
                            "Fishermen, harbormaster, the friendly robber and event cards.")),
            new Mode("tbs", Text.of("Thương nhân: kịch bản", "Traders: scenarios"),
                    Text.of("Sông ngòi, đoàn lữ hành và man rợ tấn công.", "Rivers, caravans and the barbarian attack.")));

    private static final List<Lesson> ALL = new ArrayList<>();
    private static final Map<String, Lesson> BY_ID = new LinkedHashMap<>();

    static {
        List<Lesson> list = new ArrayList<>();
        list.addAll(BaseLessons.all());
        list.addAll(SeaLessons.all());
        list.addAll(CkLessons.all());
        list.addAll(TraderLessons.all());
        // Teaching order follows MODES.
        for (Mode m : MODES) for (Lesson l : list) if (l.mode.equals(m.id())) ALL.add(l);
        for (Lesson l : ALL) {
            l.validate();
            if (BY_ID.put(l.id, l) != null) throw new IllegalStateException("Duplicate lesson " + l.id);
        }
    }

    private Lessons() {}

    public static List<Lesson> all() { return ALL; }

    public static Lesson get(String id) { return BY_ID.get(id); }

    /** The next lesson in the same mode, or null after the last one. */
    public static String after(String id) {
        Lesson l = BY_ID.get(id);
        boolean found = false;
        for (Lesson x : ALL) {
            if (found) return x.mode.equals(l.mode) ? x.id : null;
            if (x == l) found = true;
        }
        return null;
    }

    public static Map<String, Object> catalog() {
        List<Object> modes = new ArrayList<>();
        for (Mode m : MODES) {
            Map<String, Object> mm = new LinkedHashMap<>();
            mm.put("id", m.id());
            mm.put("title", m.title().json());
            mm.put("summary", m.summary().json());
            List<Object> lessons = new ArrayList<>();
            for (Lesson l : ALL) if (l.mode.equals(m.id())) lessons.add(l.catalogEntry());
            mm.put("lessons", lessons);
            modes.add(mm);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("t", "tutorials");
        out.put("modes", modes);
        return out;
    }
}
