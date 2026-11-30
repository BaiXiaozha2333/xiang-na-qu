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
    private Sensor rotationSensor;
    private Sensor accelSensor;
    private Sensor magSensor;
    private boolean started = false;
    private final float[] rotation = new float[9];
    private final float[] orientation = new float[3];
    private final float[] accel = new float[3];
    private final float[] mag = new float[3];
    private boolean hasAccel = false;
    private boolean hasMag = false;

    @Override
    public void load() {
        manager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (manager == null) return;
        rotationSensor = manager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (rotationSensor == null) {
            rotationSensor = manager.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
        }
        accelSensor = manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        magSensor = manager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (started) {
            call.resolve();
            return;
        }
        if (manager == null) {
            call.reject("没有传感器服务");
            return;
        }
        try {
            if (rotationSensor != null) {
                manager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_GAME);
            } else if (accelSensor != null && magSensor != null) {
                manager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_GAME);
                manager.registerListener(this, magSensor, SensorManager.SENSOR_DELAY_GAME);
            } else {
                call.reject("没有方向传感器");
                return;
            }
            started = true;
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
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
        if (type == Sensor.TYPE_ROTATION_VECTOR || type == Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR) {
            SensorManager.getRotationMatrixFromVector(rotation, event.values);
            SensorManager.getOrientation(rotation, orientation);
            emit(orientation[0]);
            return;
        }
        if (type == Sensor.TYPE_ACCELEROMETER) {
            System.arraycopy(event.values, 0, accel, 0, 3);
            hasAccel = true;
        } else if (type == Sensor.TYPE_MAGNETIC_FIELD) {
            System.arraycopy(event.values, 0, mag, 0, 3);
            hasMag = true;
        } else {
            return;
        }
        // 没有旋转矢量时，用加速度计 + 磁力计合成绝对方向
        if (hasAccel && hasMag && SensorManager.getRotationMatrix(rotation, null, accel, mag)) {
            SensorManager.getOrientation(rotation, orientation);
            emit(orientation[0]);
        }
    }

    private void emit(double azimuthRad) {
        double azimuth = Math.toDegrees(azimuthRad);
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
