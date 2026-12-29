package dev.mimir.app;

import androidx.sqlite.SQLiteConnection;
import androidx.sqlite.SQLiteStatement;
import androidx.sqlite.driver.bundled.BundledSQLiteDriver;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Bridge to the SQLite bundled by androidx (ADR 0002). Capacitor calls plugin methods on a single
 * background thread, so one connection is enough.
 */
@CapacitorPlugin(name = "MimirSqlite")
public class SqlitePlugin extends Plugin {

    // Fundamental datatypes of SQLite.
    private static final int INTEGER = 1;
    private static final int FLOAT = 2;
    private static final int NULL = 5;

    private SQLiteConnection connection;

    @Override
    public void load() {
        File path = getContext().getDatabasePath("mimir.db");
        path.getParentFile().mkdirs();
        connection = new BundledSQLiteDriver().open(path.getAbsolutePath());
        execute("PRAGMA journal_mode=WAL");
        // FULL: a confirmed commit survives power loss, not only an app crash.
        execute("PRAGMA synchronous=FULL");
        execute("PRAGMA foreign_keys=ON");
    }

    @PluginMethod
    public void transaction(PluginCall call) {
        try {
            JSArray statements = call.getArray("statements");
            execute("BEGIN IMMEDIATE");
            try {
                for (int i = 0; i < statements.length(); i++) {
                    JSONObject item = statements.getJSONObject(i);
                    SQLiteStatement statement = prepare(item.getString("sql"), item.optJSONArray("args"));
                    try {
                        statement.step();
                    } finally {
                        statement.close();
                    }
                }
                execute("COMMIT");
            } catch (Exception error) {
                execute("ROLLBACK");
                throw error;
            }
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage());
        }
    }

    @PluginMethod
    public void query(PluginCall call) {
        try {
            SQLiteStatement statement = prepare(call.getString("sql"), call.getArray("args"));
            try {
                JSArray rows = new JSArray();
                while (statement.step()) {
                    JSObject row = new JSObject();
                    for (int column = 0; column < statement.getColumnCount(); column++) {
                        String name = statement.getColumnName(column);
                        int type = statement.getColumnType(column);
                        if (type == NULL) row.put(name, JSONObject.NULL);
                        else if (type == INTEGER) row.put(name, statement.getLong(column));
                        else if (type == FLOAT) row.put(name, statement.getDouble(column));
                        else row.put(name, statement.getText(column));
                    }
                    rows.put(row);
                }
                JSObject result = new JSObject();
                result.put("rows", rows);
                call.resolve(result);
            } finally {
                statement.close();
            }
        } catch (Exception error) {
            call.reject(error.getMessage());
        }
    }

    private void execute(String sql) {
        SQLiteStatement statement = connection.prepare(sql);
        try {
            statement.step();
        } finally {
            statement.close();
        }
    }

    private SQLiteStatement prepare(String sql, JSONArray args) throws JSONException {
        SQLiteStatement statement = connection.prepare(sql);
        for (int i = 0; args != null && i < args.length(); i++) {
            Object value = args.get(i);
            if (args.isNull(i)) statement.bindNull(i + 1);
            else if (value instanceof Integer || value instanceof Long) statement.bindLong(i + 1, ((Number) value).longValue());
            else if (value instanceof Number) statement.bindDouble(i + 1, ((Number) value).doubleValue());
            else statement.bindText(i + 1, value.toString());
        }
        return statement;
    }
}
