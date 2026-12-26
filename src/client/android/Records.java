package io.github.autumninsurgea.game;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteDoneException;
import android.database.sqlite.SQLiteStatement;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;

// All calls run on one background thread. The live row includes in-progress
// AI turns. Numbered snapshots capture the first human turn in each round.
final class Records {
    static final int LIMIT = 8_000_000;
    private final SQLiteDatabase db;
    Records(Context context) {
        db = context.openOrCreateDatabase("surgea.sqlite", Context.MODE_PRIVATE, null);
        db.enableWriteAheadLogging();
        db.execSQL("CREATE TABLE IF NOT EXISTS turns(slot TEXT NOT NULL,turn INTEGER NOT NULL," +
            "summary TEXT NOT NULL,raw TEXT NOT NULL,PRIMARY KEY(slot, turn))");
    }

    private void store(String id, JSONObject summary, String raw) throws Exception {
        int round = summary.getInt("round");
        if (round < 1 || raw.getBytes(StandardCharsets.UTF_8).length > LIMIT) throw new IllegalArgumentException();
        JSONObject envelope = new JSONObject(raw);
        JSONObject game = envelope.getJSONObject("game");
        if (!"autumn-v2".equals(envelope.getString("format")) ||
            !id.equals(envelope.getJSONObject("slot").getString("id")) ||
            round != game.getInt("round")) throw new IllegalArgumentException();
        ContentValues row = new ContentValues();
        row.put("slot", id);
        row.put("turn", 0);
        row.put("summary", summary.toString());
        row.put("raw", raw);
        db.beginTransaction();
        try {
            db.replaceOrThrow("turns", null, row);
            if (game.getInt("currentPlayer") == 0 && "playing".equals(game.getString("status"))) {
                db.execSQL("INSERT OR IGNORE INTO turns VALUES (?,?,?,?)", new Object[]{id,round,"",raw});
                db.execSQL("DELETE FROM turns WHERE slot=? AND turn>0 AND turn NOT IN " +
                    "(SELECT turn FROM turns WHERE slot=? ORDER BY turn DESC LIMIT 6)", new Object[]{id,id});
            }
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }

    Object request(String op, JSONObject args, String raw) throws Exception {
        JSONArray result = new JSONArray();
        if (op.equals("list")) {
            try (Cursor c = db.rawQuery("SELECT summary FROM turns WHERE turn=0", null)) {
                while (c.moveToNext()) {
                    // A damaged summary must not hide other matches.
                    try { result.put(new JSONObject(c.getString(0))); }
                    catch (JSONException malformed) { continue; }
                }
            }
            return result;
        }
        String id = args.getString("id");
        if (!id.matches("[A-Za-z0-9_-]{1,80}")) throw new IllegalArgumentException();
        switch (op) {
            case "store":
                store(id, args, raw);
                return null;
            case "read":
                // simpleQueryForString avoids Android's small CursorWindow
                // for the body of a large story-mode save.
                try (SQLiteStatement statement = db.compileStatement("SELECT raw FROM turns WHERE slot=? AND turn=?")) {
                    statement.bindString(1, id);
                    statement.bindLong(2, args.getInt("round"));
                    return statement.simpleQueryForString();
                } catch (SQLiteDoneException missing) { return null; }
            case "versions":
                try (Cursor c = db.rawQuery("SELECT turn FROM turns WHERE slot=? AND turn>0 ORDER BY turn DESC", new String[]{id})) {
                    while (c.moveToNext()) result.put(c.getInt(0));
                }
                return result;
            case "remove":
                db.delete("turns", "slot=?", new String[]{id});
                return null;
            default: throw new IllegalArgumentException();
        }
    }

    void close() { db.close(); }
}
