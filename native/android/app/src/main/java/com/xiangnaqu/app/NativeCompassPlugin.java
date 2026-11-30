package com.xiangnaqu.app;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeCompass")
public class NativeCompassPlugin extends Plugin implements SensorEventListener {
    private SensorManager manager;
    private Sensor sensor;
    private boolean started = false;
    private final float[] rotation = new float[9];
    private final float[] orientation = new float[3];

    @Override
    public void load() {
        manager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (manager != null) {
            sensor = manager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (sensor == null) {
                sensor = manager.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
            }
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (started) {
            call.resolve();
            return;
        }
        if (manager == null || sensor == null) {
            call.reject("没有方向传感器");
            return;
        }
        manager.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME);
        started = true;
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (manager != null) {
            manager.unregisterListener(this);
        }
        started = false;
        call.resolve();
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        int type = event.sensor.getType();
        if (type != Sensor.TYPE_ROTATION_VECTOR && type != Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR) return;
        SensorManager.getRotationMatrixFromVector(rotation, event.values);
        SensorManager.getOrientation(rotation, orientation);
        double azimuth = Math.toDegrees(orientation[0]);
        if (azimuth < 0) azimuth += 360;
        JSObject data = new JSObject();
        data.put("azimuth", azimuth);
        data.put("absolute", true);
        notifyListeners("heading", data);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
    }

    @Override
    protected void handleOnDestroy() {
        if (manager != null) {
            manager.unregisterListener(this);
        }
        started = false;
        super.handleOnDestroy();
    }
}
