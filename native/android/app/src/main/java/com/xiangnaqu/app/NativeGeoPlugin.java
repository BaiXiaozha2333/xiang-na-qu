package com.xiangnaqu.app;

import android.Manifest;
import android.content.Context;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Looper;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "NativeGeo",
    permissions = {
        @Permission(
            strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION },
            alias = "location"
        )
    }
)
public class NativeGeoPlugin extends Plugin {
    private LocationManager manager;
    private LocationListener listener;
    private boolean started = false;

    @Override
    public void load() {
        manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
    }

    private boolean granted() {
        return getPermissionState("location") == PermissionState.GRANTED;
    }

    @PluginMethod
    public void once(PluginCall call) {
        if (!granted()) {
            requestPermissionForAlias("location", call, "onPermission");
            return;
        }
        onceInternal(call);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (!granted()) {
            requestPermissionForAlias("location", call, "onPermission");
            return;
        }
        startInternal(call);
    }

    @PermissionCallback
    private void onPermission(PluginCall call) {
        if (!granted()) {
            call.reject("定位权限被拒绝");
            return;
        }
        if ("start".equals(call.getMethodName())) {
            startInternal(call);
        } else {
            onceInternal(call);
        }
    }

    private void startInternal(PluginCall call) {
        if (started) {
            call.resolve();
            return;
        }
        if (manager == null) {
            call.reject("没有定位服务");
            return;
        }
        listener = new LocationListener() {
            @Override
            public void onLocationChanged(Location location) {
                if (location != null) emit(location);
            }

            @Override
            public void onStatusChanged(String provider, int status, Bundle extras) {
            }

            @Override
            public void onProviderEnabled(String provider) {
            }

            @Override
            public void onProviderDisabled(String provider) {
            }
        };
        try {
            if (manager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, listener, Looper.getMainLooper());
            }
            if (manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                manager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 1000L, 0f, listener, Looper.getMainLooper());
            }
            started = true;
            call.resolve();
        } catch (SecurityException e) {
            call.reject(e.getMessage());
        }
    }

    private void onceInternal(PluginCall call) {
        if (manager == null) {
            call.reject("没有定位服务");
            return;
        }
        try {
            Location best = null;
            for (String provider : manager.getProviders(true)) {
                Location loc = manager.getLastKnownLocation(provider);
                if (loc != null && (best == null || loc.getTime() > best.getTime())) {
                    best = loc;
                }
            }
            if (best != null) {
                emit(best);
                call.resolve();
                return;
            }

            final LocationListener[] one = new LocationListener[1];
            one[0] = new LocationListener() {
                @Override
                public void onLocationChanged(Location location) {
                    if (location != null) emit(location);
                    try {
                        manager.removeUpdates(one[0]);
                    } catch (Exception ignored) {
                    }
                    call.resolve();
                }

                @Override
                public void onStatusChanged(String provider, int status, Bundle extras) {
                }

                @Override
                public void onProviderEnabled(String provider) {
                }

                @Override
                public void onProviderDisabled(String provider) {
                }
            };
            if (manager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0L, 0f, one[0], Looper.getMainLooper());
            }
            if (manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                manager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 0L, 0f, one[0], Looper.getMainLooper());
            }
        } catch (SecurityException e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (manager != null && listener != null) {
            try {
                manager.removeUpdates(listener);
            } catch (Exception ignored) {
            }
        }
        listener = null;
        started = false;
        call.resolve();
    }

    private void emit(Location loc) {
        JSObject data = new JSObject();
        data.put("lat", loc.getLatitude());
        data.put("lng", loc.getLongitude());
        data.put("accuracy", loc.hasAccuracy() ? loc.getAccuracy() : 0);
        data.put("speed", loc.hasSpeed() ? loc.getSpeed() : null);
        data.put("bearing", loc.hasBearing() ? loc.getBearing() : null);
        data.put("ts", loc.getTime());
        data.put("source", "gps");
        notifyListeners("position", data);
    }

    @Override
    protected void handleOnDestroy() {
        if (manager != null && listener != null) {
            try {
                manager.removeUpdates(listener);
            } catch (Exception ignored) {
            }
        }
        listener = null;
        started = false;
        super.handleOnDestroy();
    }
}
