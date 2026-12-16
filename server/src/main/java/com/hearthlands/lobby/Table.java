package com.hearthlands.lobby;


import java.util.Map;

/** Something a connection sits at: a shared game room or a private tutorial. */
interface Table {
    void handle(Connection conn, Map<String, Object> msg);

    void leave(Connection conn);

    void disconnect(Connection conn);
}
