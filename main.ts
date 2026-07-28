
//% color=#ff0011  icon="\uf06d" block="nezha_lc" blockId="nezha_lc"
namespace nezha_lc {

    export enum MovementDirection {
        //%block="clockwise"
        CW = 1,
        //%block="counterclockwise"
        CCW = 2
    }
    export enum ServoMotionMode {
        //%block="clockwise"
        CW = 2,
        //%block="counterclockwise"
        CCW = 3,
        //%block="shortest path"
        ShortPath = 1
    }
    
    export enum DelayMode {
        //%block="automatic delay"
        AutoDelayStatus = 1,
        //%block="no delay"
        NoDelay = 0,
        //%block="wait until stopped"
        WaitUntilStopped = 2
    }
    export enum SportsMode {
        //%block="degrees"
        Degree = 2,
        //%block="turns"
        Circle = 1,
        //%block="seconds"
        Second = 3
    }
    
    
    export enum VerticallDirection {
        //%block="forward"
        Up = 1,
        //%block="backward"
        Down = 2
    }
    
    export enum Uint {
        //%block="cm"
        cm = 1,
        //%block="inch"
        inch = 2
    }
    
    export enum DistanceAndAngleUnit {
        //%block="degrees"
        Degree = 2,
        //%block="turns"
        Circle = 1,
        //%block="seconds"
        Second = 3,
        //%block="cm"
        cm = 4,
        //%block="inch"
        inch = 5
    }
    
    export enum MotorPostion {
        //%block="M1"
        M1 = 1,
        //%block="M2"
        M2 = 2,
        //%block="M3"
        M3 = 3,
        //%block="M4"
        M4 = 4
    }

    let i2cAddr: number = 0x10;
    let servoSpeedGlobal = 900
    // 相对角度值(用于相对角度值归零函数)
    let relativeAngularArr = [0, 0, 0, 0];
    // 组合积木块变量
    let motorLeftGlobal = 0
    let motorRightGlobal = 0
    let degreeToDistance = 0
    let wheelBaseDistance = 0
    let comboRotateCalibrationFactor = 1.0
    // Referenz fuer den Phasenabgleich, in Rohschritten zu 0,1 Grad.
    //
    // Gespeichert wird die SUMME beider Winkel, nicht ihre Differenz. Die
    // Motoren sind spiegelbildlich montiert - vorwaerts dreht links gegen den
    // Uhrzeigersinn (Winkel sinkt), rechts mit ihm (Winkel steigt). Eine
    // Differenz waechst dadurch mit dem doppelten Fahrweg, auch wenn beide
    // exakt im Takt laufen. Die Summe bleibt dagegen konstant und aendert sich
    // nur, wenn eine Seite der anderen davonlaeuft.
    let phaseRefSum = 0
    let phaseRefSet = false
    // Obergrenze je Korrekturfahrt. Schuetzt davor, dass ein Rechenfehler in
    // eine mehrfache Umdrehung umschlaegt; groessere Abweichungen werden ueber
    // mehrere Aufrufe abgebaut.
    const phaseMaxCorrectionDeg = 180

    export function delayMs(ms: number): void {
        let time = input.runningTime() + ms
        while (time >= input.runningTime()) {

        }
    }

    export function motorDelay(value: number, motorFunction: SportsMode) {
        let delayTime = 0;
        if (value == 0 || servoSpeedGlobal == 0) {
            return;
        } else if (motorFunction == SportsMode.Circle) {
            delayTime = value * 360000.0 / servoSpeedGlobal + 500;
        } else if (motorFunction == SportsMode.Second) {
            delayTime = (value * 1000);
        } else if (motorFunction == SportsMode.Degree) {
            delayTime = value * 1000.0 / servoSpeedGlobal + 500;
        }
        basic.pause(delayTime);

    }

    //% group="Basic functions"
    //% block="set %motor at %speed\\%to run %direction %value %mode || %isDelay"
    //% inlineInputMode=inline
    //% speed.min=0  speed.max=100
    //% weight=407 
    export function move(motor: MotorPostion, speed: number, direction: MovementDirection, value: number, mode: SportsMode, isDelay: DelayMode = DelayMode.AutoDelayStatus): void {
        if (speed <= 0 || value <= 0) {
            // 速度和运行值不能小于等于0
            return;
        }
        setServoSpeed(speed);
        __move(motor, direction, value, mode);
        // WaitUntilStopped zuerst pruefen - es ist ebenfalls truthy und wuerde
        // sonst in den Schaetzpfad laufen.
        if (isDelay == DelayMode.WaitUntilStopped) {
            waitMotorIdle(motor);
        } else if (isDelay) {
            motorDelay(value, mode);
        }
    }

    export function __move(motor: MotorPostion, direction: MovementDirection, value: number, mode: SportsMode): void {

        let buf = pins.createBuffer(8);
        buf[0] = 0xFF;
        buf[1] = 0xF9;
        buf[2] = motor;
        buf[3] = direction;
        buf[4] = 0x70;
        buf[5] = (value >> 8) & 0XFF;
        buf[6] = mode;
        buf[7] = (value >> 0) & 0XFF;
        pins.i2cWriteBuffer(i2cAddr, buf);

    }

    //% group="Basic functions"
    //% weight=406
    //% block="set %motor to rotate %turnMode at angle %angle || %isDelay  "
    //% angle.min=0  angle.max=359
    //% inlineInputMode=inline
    export function moveToAbsAngle(motor: MotorPostion, turnMode: ServoMotionMode, angle: number, isDelay: DelayMode = DelayMode.AutoDelayStatus): void {
        while (angle < 0) {
            angle += 360
        }
        angle %= 360
        let buf = pins.createBuffer(8)
        buf[0] = 0xFF;
        buf[1] = 0xF9;
        buf[2] = motor;
        buf[3] = 0x00;
        buf[4] = 0x5D;
        buf[5] = (angle >> 8) & 0XFF;
        buf[6] = turnMode;
        buf[7] = (angle >> 0) & 0XFF;
        pins.i2cWriteBuffer(i2cAddr, buf);
        delayMs(4);// 等待不能删除，且禁止有其他任务插入，否则有BUG
        if (isDelay == DelayMode.WaitUntilStopped) {
            waitMotorIdle(motor);
        } else if (isDelay) {
            motorDelay(0.5, SportsMode.Second)
        }
    }

    //% group="Basic functions"
    //% weight=404
    //% block="set %motor shutting down the motor"
    export function stop(motor: MotorPostion): void {
        let buf = pins.createBuffer(8)
        buf[0] = 0xFF;
        buf[1] = 0xF9;
        buf[2] = motor;
        buf[3] = 0x00;
        buf[4] = 0x5F;
        buf[5] = 0x00;
        buf[6] = 0xF5;
        buf[7] = 0x00;
        pins.i2cWriteBuffer(i2cAddr, buf);
    }

    export function __start(motor: MotorPostion, direction: MovementDirection, speed: number): void {
        let buf = pins.createBuffer(8)
        buf[0] = 0xFF;
        buf[1] = 0xF9;
        buf[2] = motor;
        buf[3] = direction;
        buf[4] = 0x60;
        buf[5] = Math.floor(speed);
        buf[6] = 0xF5;
        buf[7] = 0x00;
        pins.i2cWriteBuffer(i2cAddr, buf);
    }

    //% group="Basic functions"
    //% weight=403
    //% block="set the speed of %motor to %speed \\% and start the motor"
    //% speed.min=-100  speed.max=100
    export function start(motor: MotorPostion, speed: number): void {
        if (speed < -100) {
            speed = -100
        }else if (speed > 100) {
            speed = 100
        }
        let direction = speed > 0 ? MovementDirection.CW : MovementDirection.CCW
        __start(motor, direction, Math.abs(speed))
    }

    export function readAngle(motor: MotorPostion): number {
        delayMs(4)
        let buf = pins.createBuffer(8);
        buf[0] = 0xFF;
        buf[1] = 0xF9;
        buf[2] = motor;
        buf[3] = 0x00;
        buf[4] = 0x46;
        buf[5] = 0x00;
        buf[6] = 0xF5;
        buf[7] = 0x00;
        pins.i2cWriteBuffer(i2cAddr, buf);
        delayMs(4)
        let arr = pins.i2cReadBuffer(i2cAddr, 4);
        return (arr[3] << 24) | (arr[2] << 16) | (arr[1] << 8) | (arr[0]);
    }

    //% group="Basic functions"
    //% weight=402
    //%block="%motor absolute angular value"
    export function readAbsAngle(motor: MotorPostion): number {
        let position = readAngle(motor)
        while (position < 0) {
            position += 3600;
        }
        return (position % 3600) * 0.1;
    }

    //% group="Basic functions"
    //% weight=402
    //%block="%motor relative angular value"
    export function readRelAngle(motor: MotorPostion): number {
        return (readAngle(motor) - relativeAngularArr[motor - 1]) * 0.1;
    }

    //% group="Basic functions"
    //% weight=400
    //%block="%motor speed (laps/sec)"
    export function readSpeed(motor: MotorPostion): number {
        delayMs(4)
        let buf = pins.createBuffer(8)
        buf[0] = 0xFF;
        buf[1] = 0xF9;
        buf[2] = motor;
        buf[3] = 0x00;
        buf[4] = 0x47;
        buf[5] = 0x00;
        buf[6] = 0xF5;
        buf[7] = 0x00;
        pins.i2cWriteBuffer(i2cAddr, buf);
        delayMs(4)
        let arr = pins.i2cReadBuffer(i2cAddr, 2);
        let retData = (arr[1] << 8) | (arr[0]);
        return Math.floor(retData / 3.6) * 0.01;
    }

    // --- Stillstandserkennung ---------------------------------------------
    //
    // Ausgewertet wird der Winkel, nicht readSpeed: dessen Rueckgabe ist fuer
    // Rueckwaertslauf ungeprueft und koennte als vorzeichenlose 16-Bit-Zahl
    // einen riesigen Wert liefern. readAngle ist in allen Messreihen benutzt
    // worden und verhaelt sich bekannt.
    //
    // Zwischen den Proben steht basic.pause, nicht delayMs. Nur basic.pause
    // gibt an den Scheduler ab (fiber_sleep) - andernfalls kaeme waehrend des
    // Wartens kein Tastenhandler mehr dran und ein Abbruch waere unmoeglich.
    const idleGraceMs = 250      // Anlauf abwarten, sonst sofortige Rueckkehr
    const idlePollMs = 60        // bei 272 Grad/s rund 16 Grad je Probe
    const idleSamples = 3        // so viele gleiche Proben gelten als Stillstand
    const idleTimeoutMs = 300000 // Sicherheitsnetz gegen ein haengendes Warten

    /**
     * Wartet, bis der Motor wirklich steht - gemessen statt geschaetzt.
     *
     * Der Block laesst sich von aussen unterbrechen: waehrend der Wartezeit
     * laufen andere Fibers weiter, ein stop aus einem Tastenhandler greift
     * durch und beendet damit auch dieses Warten.
     */
    //% group="Basic functions"
    //% weight=397
    //% block="wait until %motor stopped"
    export function waitMotorIdle(motor: MotorPostion): void {
        const deadline = input.runningTime() + idleTimeoutMs;
        basic.pause(idleGraceMs);
        let last = readAngle(motor);
        let still = 0;
        while (still < idleSamples && input.runningTime() < deadline) {
            basic.pause(idlePollMs);
            const now = readAngle(motor);
            if (now == last) {
                still++;
            } else {
                still = 0;
                last = now;
            }
        }
    }

    /**
     * Wartet, bis beide ueber setComboMotor festgelegten Motoren stehen.
     *
     * Auch das laesst sich von aussen abbrechen - ein stop aus einem
     * Tastenhandler beendet die Fahrt und damit das Warten.
     */
    //% group="Application functions"
    //% weight=393
    //% block="wait until motors stopped"
    export function waitUntilIdle(): void {
        if (motorLeftGlobal <= 0 || motorRightGlobal <= 0) {
            return;
        }
        const deadline = input.runningTime() + idleTimeoutMs;
        basic.pause(idleGraceMs);
        let lastL = readAngle(motorLeftGlobal);
        let lastR = readAngle(motorRightGlobal);
        let still = 0;
        while (still < idleSamples && input.runningTime() < deadline) {
            basic.pause(idlePollMs);
            const l = readAngle(motorLeftGlobal);
            const r = readAngle(motorRightGlobal);
            if (l == lastL && r == lastR) {
                still++;
            } else {
                still = 0;
                lastL = l;
                lastR = r;
            }
        }
    }

    // --- Phasenabgleich ---------------------------------------------------
    //
    // Gedacht fuer Aufbauten mit vielen kleinen Bewegungen, etwa Laufroboter:
    // dort summieren sich Restfehler aus Anlauf und Auslauf ueber die Schritte
    // auf, bis die beiden Seiten sichtbar aus dem Takt geraten.
    //
    // Gearbeitet wird mit der Differenz der beiden Winkel. Ein gemeinsamer
    // Versatz beider Motoren ist damit egal - nur ihr Verhaeltnis zaehlt.

    /**
     * Merkt sich die aktuelle Winkeldifferenz beider Motoren als Sollzustand.
     * Einmal beim Start aufrufen, wenn die Beine richtig zueinander stehen.
     */
    //% group="Application functions"
    //% weight=392
    //% block="remember current phase"
    export function rememberPhase(): void {
        if (motorLeftGlobal <= 0 || motorRightGlobal <= 0) {
            return;
        }
        phaseRefSum = readAngle(motorLeftGlobal) + readAngle(motorRightGlobal);
        phaseRefSet = true;
    }

    /**
     * Abweichung von der gemerkten Phase, in Grad. Positiv heisst, die linke
     * Seite ist der rechten vorausgelaufen.
     *
     * Gemeinsame Fahrt beider Motoren aendert den Wert nicht - nur wenn eine
     * Seite mehr Weg macht als die andere, waechst er.
     *
     * Ohne vorheriges rememberPhase immer 0.
     */
    //% group="Application functions"
    //% weight=391
    //% block="phase error in degrees"
    export function phaseError(): number {
        if (!phaseRefSet || motorLeftGlobal <= 0 || motorRightGlobal <= 0) {
            return 0;
        }
        const now = readAngle(motorLeftGlobal) + readAngle(motorRightGlobal);
        // Vorzeichen gedreht, damit "links voraus" positiv ist: links faehrt
        // vorwaerts gegen den Uhrzeigersinn, sein Rohwinkel sinkt dabei.
        return -(now - phaseRefSum) * 0.1;   // readAngle zaehlt in 0,1 Grad
    }

    /**
     * Fuehrt die beiden Motoren wieder auf die gemerkte Phase zusammen.
     *
     * Die Abweichung wird haelftig auf beide Seiten verteilt statt eine Seite
     * allein nachzufuehren - so ist der Ruck je Motor nur halb so gross und die
     * mittlere Lage der Mechanik bleibt erhalten.
     *
     * Aufrufen, wenn die Motoren stehen. Waehrend einer laufenden Fahrt wuerde
     * der Korrekturbefehl die Fahrt ueberschreiben.
     *
     * Feiner als ein Grad geht nicht: __move ueberträgt den Wert als ganze
     * Zahl. Abweichungen unter einem Grad bleiben deshalb stehen.
     * @param speed Drehzahl der Korrekturfahrt, eg: 20
     */
    //% group="Application functions"
    //% weight=390
    //% block="restore phase at %speed \\%"
    //% speed.min=1 speed.max=100 speed.defl=20
    export function restorePhase(speed: number): void {
        if (!phaseRefSet || motorLeftGlobal <= 0 || motorRightGlobal <= 0) {
            return;
        }
        if (speed <= 0) {
            return;
        }

        const err = phaseError();
        let total = Math.round(Math.abs(err));
        if (total < 1) {
            return;   // unterhalb der Aufloesung des Fahrbefehls
        }
        if (total > phaseMaxCorrectionDeg) {
            total = phaseMaxCorrectionDeg;
        }

        // Aufteilen, ohne dass durch Runden etwas verlorengeht: beide Anteile
        // ergeben zusammen exakt die Korrektur, auch bei ungerader Gradzahl.
        const partL = Math.floor(total / 2);
        const partR = total - partL;

        setServoSpeed(speed);

        // Beide Motoren drehen in dieselbe Richtung - bei spiegelbildlicher
        // Montage ist das eine Drehung auf der Stelle, und genau die ist eine
        // Phasenkorrektur. Ist links vorausgelaufen, wird links zurueck- und
        // rechts vorgefahren; beides ergibt dieselbe Drehrichtung.
        const dir = err > 0 ? MovementDirection.CW : MovementDirection.CCW;
        if (partL > 0) {
            __move(motorLeftGlobal, dir, partL, SportsMode.Degree);
        }
        if (partR > 0) {
            __move(motorRightGlobal, dir, partR, SportsMode.Degree);
        }

        waitUntilIdle();
    }

    //% group="Basic functions"
    //% weight=399
    //%block="set servo %motor to zero"
    export function reset(motor: MotorPostion): void {
        let buf = pins.createBuffer(8)
        buf[0] = 0xFF;
        buf[1] = 0xF9;
        buf[2] = motor;
        buf[3] = 0x00;
        buf[4] = 0x1D;
        buf[5] = 0x00;
        buf[6] = 0xF5;
        buf[7] = 0x00;
        pins.i2cWriteBuffer(i2cAddr, buf);
        relativeAngularArr[motor - 1] = 0;
        motorDelay(1, SportsMode.Second)
    }

    //% group="Basic functions"
    //% weight=399
    //%block="set servo %motor relative angular to zero"
    export function resetRelAngleValue(motor: MotorPostion) {
        relativeAngularArr[motor - 1] = readAngle(motor);
    }

    export function setServoSpeed(speed: number): void {
        if(speed < 0) speed = 0;
        speed *= 9;
        servoSpeedGlobal = speed;
        let buf = pins.createBuffer(8)
        buf[0] = 0xFF;
        buf[1] = 0xF9;
        buf[2] = 0x00;
        buf[3] = 0x00;
        buf[4] = 0x77;
        buf[5] = (speed >> 8) & 0XFF;
        buf[6] = 0x00;
        buf[7] = (speed >> 0) & 0XFF;
        pins.i2cWriteBuffer(i2cAddr, buf);

    }

    //% group="Application functions"
    //% weight=410
    //%block="set the running motor to left wheel %motor_l right wheel %motor_r"
    export function setComboMotor(motor_l: MotorPostion, motor_r: MotorPostion): void {
        motorLeftGlobal = motor_l;
        motorRightGlobal = motor_r;
    }

    //% group="Application functions"
    //% weight=409
    //%block="Set %speed\\% speed and move %direction"
    //% speed.min=0  speed.max=100
    export function comboRun(speed: number, direction: VerticallDirection): void {
        if (speed < 0) {
            speed = 0;
        } else if (speed > 100) {
            speed = 100;
        }
        __start(motorLeftGlobal, direction % 2 + 1, speed);
        __start(motorRightGlobal, (direction + 1) % 2 + 1, speed);
    }

    // Zielvorgabe fuer comboRunSynced, in Grad. Muss in 16 Bit passen, __move
    // ueberträgt zwei Byte. 65000 Grad sind bei 19 cm Radumfang rund 34 m.
    //
    // Bewusst in Grad und nicht in Umdrehungen: mit 20000 Umdrehungen als Ziel
    // lief dieselbe Fahrt mit nur 15 Grad/s statt 272. Nicht die Betriebsart
    // ist schuld - 1 Umdrehung und 360 Grad brauchen nachgemessen exakt gleich
    // lang (1,62 s). Es ist die Groesse: 20000 Umdrehungen sind intern 7,2
    // Millionen Grad, und daran verschluckt sich die Firmware. In Grad bleibt
    // der Wert innerhalb der 16 Bit, die ohnehin uebertragen werden.
    const syncRunDegrees = 65000

    /**
     * Faehrt geradeaus wie comboRun, aber phasentreu.
     *
     * Statt des Drehzahlkommandos bekommen beide Motoren dasselbe, absichtlich
     * sehr weit entfernte Positionsziel. Dadurch koppelt der Regler sie
     * aneinander: faellt einer zurueck, holt er wieder auf, weil er dasselbe
     * Ziel abarbeiten muss.
     *
     * Gemessen ueber 10 s bei 30 %:
     *   waehrend der Fahrt   |L-R| = 0..2 Grad auf 2719 Grad Weg, also 0,07 %
     *   nach dem Anhalten    4,2..4,7 Grad - der Nachlauf ist asymmetrisch
     *                        (links 4,4..5,0, rechts 1,7..2,0)
     *   comboRun zum Vergleich  19,4..46,3 Grad
     *
     * Ein Drehzahlausgleich zwischen den Motoren ist hier weder noetig noch
     * sinnvoll - er wuerde das gemeinsame Ziel gerade wieder aufbrechen, das
     * die Kopplung ueberhaupt erst erzeugt.
     *
     * Achtung, die Drehzahl liegt auf der Skala der uebrigen Positionsbloecke:
     * 30 % ergeben 272 Grad/s wie bei comboMove und comboRotate, waehrend
     * comboRun bei derselben Zahl 342 Grad/s faehrt.
     *
     * Der Block kehrt sofort zurueck, die Motoren laufen weiter. Beendet wird
     * mit "stop movement" (comboStop) - das bricht die Positionsfahrt sauber
     * ab, gemessener Nachlauf unter 0,5 Grad, danach exakt null.
     * @param speed Drehzahl in Prozent, eg: 50
     */
    //% group="Application functions"
    //% weight=394
    //% block="set %speed \\% speed and move %direction phase-locked"
    //% speed.min=0 speed.max=100
    export function comboRunSynced(speed: number, direction: VerticallDirection): void {
        if (motorLeftGlobal <= 0 || motorRightGlobal <= 0) {
            return;
        }
        if (speed <= 0) {
            return;
        } else if (speed > 100) {
            speed = 100;
        }

        setServoSpeed(speed);
        __move(motorLeftGlobal, verticalToMovement(direction, true), syncRunDegrees, SportsMode.Degree);
        __move(motorRightGlobal, verticalToMovement(direction, false), syncRunDegrees, SportsMode.Degree);
    }


    //% group="Application functions"
    //% weight=406
    //%block="stop movement"
    export function comboStop(): void {
        stop(motorLeftGlobal)
        stop(motorRightGlobal)
    }

    /**
    * The distance length of the motor movement per circle
    */
    //% group="Application functions"
    //% weight=404
    //%block="Set the wheel circumference to %value %unit"
    export function setWheelPerimeter(value: number, unit: Uint): void {
        if(value < 0){
            value = 0;
        }
        if (unit == Uint.inch) {
            degreeToDistance = value * 2.54
        }else{
            degreeToDistance = value
        }
    }

    //% group="Application functions"
    //% weight=402
    //%block="set wheelbase (distance between wheels) to %value %unit"
    export function setWheelBase(value: number, unit: Uint): void {
        if(value < 0){
            value = 0;
        }
        if (unit == Uint.inch) {
            wheelBaseDistance = value * 2.54
        }else{
            wheelBaseDistance = value
        }
    }

    //% group="Application functions"
    //% weight=403
    //%block="Combination Motor Move at %speed to %direction %value %uint "
    //% speed.min=0  speed.max=100
    //% inlineInputMode=inline
    export function comboMove(speed: number, direction: VerticallDirection, value: number, uint: DistanceAndAngleUnit): void {
        if(speed <= 0){
            return;
        }
        setServoSpeed(speed)
        let mode;
        switch (uint) {
            case DistanceAndAngleUnit.Circle:
                mode = SportsMode.Circle;
                break;
            case DistanceAndAngleUnit.Degree:
                mode = SportsMode.Degree;
                break;
            case DistanceAndAngleUnit.Second:
                mode = SportsMode.Second;
                break;
            case DistanceAndAngleUnit.cm:
                value = 360 * value / degreeToDistance
                mode = SportsMode.Degree;
                break;
            case DistanceAndAngleUnit.inch:
                value = 360 * value * 2.54 / degreeToDistance
                mode = SportsMode.Degree;
                break;
        }
        if (direction == VerticallDirection.Up) {
            __move(motorLeftGlobal, MovementDirection.CCW, value, mode)
            __move(motorRightGlobal, MovementDirection.CW, value, mode)
        }
        else {
            __move(motorLeftGlobal, MovementDirection.CW, value, mode)
            __move(motorRightGlobal, MovementDirection.CCW, value, mode)
        }
        // Gemessen statt geschaetzt. motorDelay rechnet die Dauer aus
        // wert/(speed*9) und liegt damit systematisch daneben: auf kurzen
        // Fahrten kostet die Rampe Zeit (360 Grad ergaben 222 statt 272 Grad/s),
        // und der Wert stammt aus einer globalen Variablen, die jeder andere
        // Block verstellt haben kann.
        waitUntilIdle();
    }

    //% group="Application functions"
    //% weight=402
    //%block="set the left wheel speed at %speed_l \\%, right wheel speed at %speed_r \\% and start the motor"
    //% speed_l.min=-100  speed_l.max=100 speed_r.min=-100  speed_r.max=100
    export function comboStart(speed_l: number, speed_r: number): void {
        start(motorLeftGlobal, -speed_l);
        start(motorRightGlobal, speed_r);
    }

    //% group="Application functions"
    //% weight=400
    //% block="combination Motor rotate by %angle degrees at %speed\\%"
    //% speed.min=0  speed.max=100
    export function comboRotate(angle: number, speed: number): void {
        if (speed <= 0 || angle == 0 || wheelBaseDistance <= 0 || degreeToDistance <= 0) {
            return;
        }
        
        let rotationDirection = angle > 0 ? MovementDirection.CW : MovementDirection.CCW;
        let absoluteAngle = Math.abs(angle);
        
        let radians = absoluteAngle * Math.PI / 180;
        let arcDistance = radians * (wheelBaseDistance / 2);
        let motorDegrees = (arcDistance * 360 * comboRotateCalibrationFactor) / degreeToDistance;
        
        setServoSpeed(speed);
        
        if (rotationDirection == MovementDirection.CW) {
            __move(motorLeftGlobal, MovementDirection.CCW, motorDegrees, SportsMode.Degree);
            __move(motorRightGlobal, MovementDirection.CCW, motorDegrees, SportsMode.Degree);
        } else {
            __move(motorLeftGlobal, MovementDirection.CW, motorDegrees, SportsMode.Degree);
            __move(motorRightGlobal, MovementDirection.CW, motorDegrees, SportsMode.Degree);
        }
        
        motorDelay(motorDegrees, SportsMode.Degree);
    }

    //% group="Application functions"
    //% weight=401
    //% block="set combo rotate calibration factor to %factor"
    export function setComboRotateCalibration(factor: number): void {
        if (factor <= 0) {
            factor = 1.0;
        }
        comboRotateCalibrationFactor = factor;
    }

    // Einheit -> Betriebsart des Positionskommandos.
    function unitToMode(unit: DistanceAndAngleUnit): SportsMode {
        if (unit == DistanceAndAngleUnit.Circle) {
            return SportsMode.Circle;
        }
        if (unit == DistanceAndAngleUnit.Second) {
            return SportsMode.Second;
        }
        return SportsMode.Degree;   // Degree, cm und inch rechnen in Grad
    }

    // Einheit -> Zahlenwert des Positionskommandos. Liefert 0, wenn fuer cm oder
    // inch kein Radumfang gesetzt wurde - sonst entstuende eine Division durch
    // null und damit ein unbrauchbares Kommando.
    function unitToValue(value: number, unit: DistanceAndAngleUnit): number {
        if (unit == DistanceAndAngleUnit.cm) {
            return degreeToDistance > 0 ? 360 * value / degreeToDistance : 0;
        }
        if (unit == DistanceAndAngleUnit.inch) {
            return degreeToDistance > 0 ? 360 * value * 2.54 / degreeToDistance : 0;
        }
        return value;
    }

    /**
     * Bewegt zwei Motoren gleichzeitig, jeden mit eigener Richtung, Drehzahl,
     * Strecke und Einheit. Anders als comboMove nutzt der Block nicht die ueber
     * setComboMotor festgelegte Zuordnung, sondern bekommt beide Motoren direkt.
     *
     * Gewartet wird, bis der laenger laufende Motor fertig ist.
     */
    //% group="Application functions"
    //% weight=398
    //% block="move left %directionL at %speedL \\% for %valueL %unitL and right %directionR at %speedR \\% for %valueR %unitR"
    //% inlineInputMode=inline
    //% speedL.min=0 speedL.max=100 speedL.defl=50
    //% speedR.min=0 speedR.max=100 speedR.defl=50
    export function moveTwoMotors(
        directionL: VerticallDirection, speedL: number, valueL: number, unitL: DistanceAndAngleUnit,
        directionR: VerticallDirection, speedR: number, valueR: number, unitR: DistanceAndAngleUnit): void {

        // Ohne setComboMotor stehen die Globalen auf 0, was kein gueltiger
        // Motorindex ist - dann waere jedes Kommando wirkungslos.
        if (motorLeftGlobal <= 0 || motorRightGlobal <= 0) {
            return;
        }

        const modeL = unitToMode(unitL);
        const modeR = unitToMode(unitR);
        const degL = unitToValue(valueL, unitL);
        const degR = unitToValue(valueR, unitR);

        const runL = speedL > 0 && degL > 0;
        const runR = speedR > 0 && degR > 0;
        if (!runL && !runR) {
            return;
        }

        // Drehzahl jeweils unmittelbar vor dem eigenen Fahrbefehl setzen.
        // Die Reihenfolge ist wesentlich und nachgemessen:
        //
        //   Speed A -> Move A -> Speed B -> Move B    wirkt
        //   Speed A -> Speed B -> Move A -> Move B    wirkt nicht
        //
        // Das Register 0x77 ist ein Rundruf, ein Motorindex darin wird
        // ignoriert. Der Regler uebernimmt den Wert aber beim Eintreffen des
        // Fahrbefehls, nicht laufend. Mit 20 % und 60 % gemessen: Verhaeltnis
        // der Drehzahlen 3,1 bei erwarteten 3,0. Beide Drehzahlen vorab zu
        // setzen ergab dagegen 1,0 - beide Motoren liefen mit dem zweiten Wert.
        if (runL) {
            setServoSpeed(speedL);
            __move(motorLeftGlobal, verticalToMovement(directionL, true), degL, modeL);
        }
        if (runR) {
            setServoSpeed(speedR);
            __move(motorRightGlobal, verticalToMovement(directionR, false), degR, modeR);
        }

        // Wartet, bis beide stehen - der laengere Motor bestimmt damit von
        // selbst die Dauer, ohne dass eine Laufzeit geschaetzt werden muesste.
        waitUntilIdle();
    }

    /**
     * Uebersetzt vorwaerts/rueckwaerts in die Drehrichtung des jeweiligen Motors.
     * Die Raeder sind spiegelbildlich montiert: fuer Vorwaertsfahrt dreht der
     * linke Motor gegen den Uhrzeigersinn, der rechte mit. Gleiche Zuordnung wie
     * in comboMove.
     */
    function verticalToMovement(direction: VerticallDirection, isLeft: boolean): MovementDirection {
        if (direction == VerticallDirection.Up) {
            return isLeft ? MovementDirection.CCW : MovementDirection.CW;
        }
        return isLeft ? MovementDirection.CW : MovementDirection.CCW;
    }

    //% group="export functions"
    //% weight=320
    //%block="version number"
    export function readVersion(): string {
        let buf = pins.createBuffer(8);
        buf[0] = 0xFF;
        buf[1] = 0xF9;
        buf[2] = 0x00;
        buf[3] = 0x00;
        buf[4] = 0x88;
        buf[5] = 0x00;
        buf[6] = 0x00;
        buf[7] = 0x00;
        pins.i2cWriteBuffer(i2cAddr, buf);
        let version = pins.i2cReadBuffer(i2cAddr, 3);
        return `V ${version[0]}.${version[1]}.${version[2]}`;
    }
}
