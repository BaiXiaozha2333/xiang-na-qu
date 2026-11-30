package com.xiangnaqu.app;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import androidx.core.content.ContextCompat;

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

    private boolean hasFine() {
        if (Build.VERSION.SDK_INT < 23) return true;
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION)
            == PackageManager.PERMISSION_GRANTED;
    }

    private boolean locationEnabled() {
        if (manager == null) return false;
        try {
            if (Build.VERSION.SDK_INT >= 28) return manager.isLocationEnabled();
            return manager.isProviderEnabled(LocationManager.GPS_PROVIDER)
                || manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
        } catch (Exception e) {
            return false;
        }
    }

    private Location lastKnown() {
        Location best = null;
        try {
            for (String provider : manager.getProviders(true)) {
                Location loc = manager.getLastKnownLocation(provider);
                if (loc != null && (best == null || loc.getTime() > best.getTime())) {
                    best = loc;
                }
            }
        } catch (SecurityException ignored) {
        }
        return best;
    }

    @PluginMethod
    public void once(PluginCall call) {
        if (!granted()) {
            requestPermissionForAlias("location", call, "onPermission");
            return;
        }
        onceInternal(call);
    }

    /** 单入口首点：权限、last-known、网络/GPS、超时都在这一个调用里完成 */
    @PluginMethod
    public void getOnce(PluginCall call) {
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
        if (!locationEnabled()) {
            call.reject("请打开系统定位");
            return;
        }

        boolean fine = hasFine();
        boolean network = false;
        boolean gps = false;
        try {
            network = manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
            gps = fine && manager.isProviderEnabled(LocationManager.GPS_PROVIDER);
        } catch (Exception ignored) {
        }
        if (!network && !gps) {
            call.reject("请打开系统定位");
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
            if (network) {
                manager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 1000L, 0f, listener, Looper.getMainLooper());
            }
            if (gps) {
                manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, listener, Looper.getMainLooper());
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
        if (!locationEnabled()) {
            call.reject("请打开系统定位");
            return;
        }

        // 先用系统里已有的位置，避免每次都从零等 GPS
        Location best = lastKnown();
        if (best != null) {
            emit(best);
            call.resolve(toData(best));
            return;
        }

        boolean fine = hasFine();
        boolean network = false;
        boolean gps = false;
        try {
            network = manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
            gps = fine && manager.isProviderEnabled(LocationManager.GPS_PROVIDER);
        } catch (Exception ignored) {
        }
        if (!network && !gps) {
            call.reject("请打开系统定位");
            return;
        }

        final boolean[] done = {false};
        final Handler handler = new Handler(Looper.getMainLooper());
        final LocationListener[] one = new LocationListener[1];

        Runnable timeout = () -> {
            if (done[0]) return;
            done[0] = true;
            try {
                manager.removeUpdates(one[0]);
            } catch (Exception ignored) {
            }
            call.reject("定位超时，请到开阔处或打开系统定位");
        };
        handler.postDelayed(timeout, 8000);

        one[0] = new LocationListener() {
            @Override
            public void onLocationChanged(Location location) {
                if (done[0] || location == null) return;
                done[0] = true;
                handler.removeCallbacks(timeout);
                try {
                    manager.removeUpdates(one[0]);
                } catch (Exception ignored) {
                }
                emit(location);
                call.resolve(toData(location));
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
            // 网络定位先请求，通常比 GPS 快；GPS 只有精确权限才请求
            if (network) {
                manager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 0L, 0f, one[0], Looper.getMainLooper());
            }
            if (gps) {
                manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0L, 0f, one[0], Looper.getMainLooper());
            }
        } catch (SecurityException e) {
            done[0] = true;
            handler.removeCallbacks(timeout);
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

    private JSObject toData(Location loc) {
        JSObject data = new JSObject();
        data.put("lat", loc.getLatitude());
        data.put("lng", loc.getLongitude());
        data.put("accuracy", loc.hasAccuracy() ? loc.getAccuracy() : 0);
        data.put("speed", loc.hasSpeed() ? loc.getSpeed() : null);
        data.put("bearing", loc.hasBearing() ? loc.getBearing() : null);
        data.put("ts", loc.getTime());
        data.put("source", "gps");
        return data;
    }

    private void emit(Location loc) {
        notifyListeners("position", toData(loc));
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
