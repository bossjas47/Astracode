package dev.hypatir.kyber;

import android.app.DownloadManager;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.OpenableColumns;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.widget.Toast;

import com.getcapacitor.BridgeActivity;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;

public class MainActivity extends BridgeActivity {
    private static final String SITE = "https://kyber.hypatir.dev";
    private static final int MAX_FILES = 4;
    private static final long MAX_BYTES = 10_000_000L; // เท่ากับลิมิตของ /share-in ฝั่ง server

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // ลิงก์ดาวน์โหลดปกติ (เช่นไฟล์ผลงาน): ส่งให้ตัวดาวน์โหลดของเครื่อง พร้อม cookie ล็อกอิน · ลิงก์ blob จัดการใน public/native.js
        getBridge().getWebView().setDownloadListener((url, userAgent, disposition, mime, length) -> {
            if (!url.startsWith("http")) return;
            try {
                DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
                String cookie = CookieManager.getInstance().getCookie(url);
                if (cookie != null) r.addRequestHeader("Cookie", cookie);
                r.addRequestHeader("User-Agent", userAgent);
                r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, URLUtil.guessFileName(url, disposition, mime));
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
                Toast.makeText(this, "Downloading…", Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "Download failed", Toast.LENGTH_SHORT).show();
            }
        });
        handleShare(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleShare(intent);
    }

    // แชร์จากแอปอื่น: ข้อความ → เปิด /chat?text=... · มีไฟล์ → ส่งเข้า /share-in (ทางเดียวกับ share target ของเว็บ) แล้วเปิดหน้าที่ server ตอบกลับ
    private void handleShare(Intent in) {
        String action = in == null ? null : in.getAction();
        boolean one = Intent.ACTION_SEND.equals(action), many = Intent.ACTION_SEND_MULTIPLE.equals(action);
        if (!one && !many) return;
        final String text = in.getStringExtra(Intent.EXTRA_TEXT), title = in.getStringExtra(Intent.EXTRA_SUBJECT);
        final ArrayList<Uri> uris = new ArrayList<>();
        if (one) {
            Uri u = in.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) uris.add(u);
        } else {
            ArrayList<Uri> l = in.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (l != null) uris.addAll(l);
        }
        // รับเฉพาะ content:// (แอปอื่นส่ง file:// ชี้ไฟล์ภายในของแอปเราให้อัปโหลดเองไม่ได้)
        for (int i = uris.size() - 1; i >= 0; i--) if (!"content".equals(uris.get(i).getScheme())) uris.remove(i);
        in.setAction(Intent.ACTION_MAIN); // หมุนจอ/เปิดแอปซ้ำ ไม่ส่งของเดิมอีกรอบ
        new Thread(() -> {
            String go = null;
            try {
                if (!uris.isEmpty()) go = upload(text, title, uris);
            } catch (Exception e) {
                go = null;
            }
            if (go == null) {
                Uri.Builder b = Uri.parse(SITE + "/chat").buildUpon();
                if (title != null) b.appendQueryParameter("title", cut(title));
                if (text != null) b.appendQueryParameter("text", cut(text));
                go = b.toString();
            }
            final String url = go;
            runOnUiThread(() -> getBridge().getWebView().loadUrl(url));
        }).start();
    }

    private static String cut(String s) {
        return s.length() > 5000 ? s.substring(0, 5000) : s;
    }

    private String upload(String text, String title, ArrayList<Uri> uris) throws Exception {
        String bd = "kyber" + System.nanoTime();
        HttpURLConnection c = (HttpURLConnection) new URL(SITE + "/share-in").openConnection();
        c.setInstanceFollowRedirects(false);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setConnectTimeout(15000);
        c.setReadTimeout(60000);
        c.setChunkedStreamingMode(0);
        c.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + bd);
        try (OutputStream o = c.getOutputStream()) {
            if (title != null) field(o, bd, "title", cut(title));
            if (text != null) field(o, bd, "text", cut(text));
            int n = 0;
            for (Uri u : uris) {
                if (n >= MAX_FILES) break;
                String name = "file", type = getContentResolver().getType(u);
                long size = -1;
                try (Cursor q = getContentResolver().query(u, null, null, null, null)) {
                    if (q != null && q.moveToFirst()) {
                        int ni = q.getColumnIndex(OpenableColumns.DISPLAY_NAME), si = q.getColumnIndex(OpenableColumns.SIZE);
                        if (ni >= 0 && q.getString(ni) != null) name = q.getString(ni);
                        if (si >= 0 && !q.isNull(si)) size = q.getLong(si);
                    }
                }
                if (size > MAX_BYTES) continue;
                try (InputStream i = getContentResolver().openInputStream(u)) {
                    if (i == null) continue;
                    put(o, "--" + bd + "\r\nContent-Disposition: form-data; name=\"files\"; filename=\"" + name.replaceAll("[\"\\r\\n]", "_") + "\"\r\nContent-Type: " + (type == null ? "application/octet-stream" : type) + "\r\n\r\n");
                    byte[] buf = new byte[16384];
                    for (int r; (r = i.read(buf)) > 0; ) o.write(buf, 0, r);
                    put(o, "\r\n");
                    n++;
                }
            }
            put(o, "--" + bd + "--\r\n");
        }
        String loc = c.getHeaderField("Location");
        c.disconnect();
        if (loc == null) return null;
        return loc.startsWith("/") ? SITE + loc : loc.startsWith(SITE + "/") ? loc : null;
    }

    private static void field(OutputStream o, String bd, String k, String v) throws Exception {
        put(o, "--" + bd + "\r\nContent-Disposition: form-data; name=\"" + k + "\"\r\n\r\n" + v + "\r\n");
    }

    private static void put(OutputStream o, String s) throws Exception {
        o.write(s.getBytes(StandardCharsets.UTF_8));
    }
}
