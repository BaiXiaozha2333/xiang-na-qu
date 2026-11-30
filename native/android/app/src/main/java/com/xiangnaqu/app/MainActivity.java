package com.xiangnaqu.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeGeoPlugin.class);
        registerPlugin(NativeCompassPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
