package com.ibfix.sulammilim;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class MediaPermissionPolicyTest {
    private static final String AUDIO = "android.webkit.resource.AUDIO_CAPTURE";
    private static final String VIDEO = "android.webkit.resource.VIDEO_CAPTURE";

    @Test
    public void onlyTheGameOrigin() {
        assertTrue(MediaPermissionPolicy.isGameOrigin("https://localhost/"));
        assertTrue(MediaPermissionPolicy.isGameOrigin("https://localhost"));
        assertFalse(MediaPermissionPolicy.isGameOrigin("http://localhost/"));
        assertFalse(MediaPermissionPolicy.isGameOrigin("https://israelb014.github.io/"));
        assertFalse(MediaPermissionPolicy.isGameOrigin("https://localhost.evil.com/"));
        assertFalse(MediaPermissionPolicy.isGameOrigin("https://localhost:8443/"));
        assertFalse(MediaPermissionPolicy.isGameOrigin(null));
        assertFalse(MediaPermissionPolicy.isGameOrigin("not a url"));
    }

    @Test
    public void audioOnly() {
        assertEquals(1, MediaPermissionPolicy.allowedResources("https://localhost/", new String[]{AUDIO, VIDEO}).length);
        assertEquals(AUDIO, MediaPermissionPolicy.allowedResources("https://localhost/", new String[]{AUDIO})[0]);
        assertEquals(0, MediaPermissionPolicy.allowedResources("https://localhost/", new String[]{VIDEO}).length);
        assertEquals(0, MediaPermissionPolicy.allowedResources("https://other.example/", new String[]{AUDIO}).length);
        assertEquals(0, MediaPermissionPolicy.allowedResources("https://localhost/", null).length);
    }
}
