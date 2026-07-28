// When the logo button is pressed, perform the following actions
input.onLogoEvent(TouchButtonEvent.Pressed, function () {
    // Stop NezhaV2 motor M1
    nezha_lc.stop(nezha_lc.MotorPostion.M1)
    // Reset the position of NezhaV2 motor M1
    nezha_lc.reset(nezha_lc.MotorPostion.M1)
})

// When button A is pressed, perform the following actions
input.onButtonPressed(Button.A, function () {
    // Set the speed of NezhaV2 motor M1 to 0 degrees/second, in clockwise direction, using degrees as the unit
    nezha_lc.move(nezha_lc.MotorPostion.M1, 60, nezha_lc.MovementDirection.CW, 0, nezha_lc.SportsMode.Degree)
    // Move NezhaV2 motor M1 to the absolute position 0, in clockwise direction
    nezha_lc.moveToAbsAngle(nezha_lc.MotorPostion.M1, nezha_lc.ServoMotionMode.CW, 0)
    // Set the speed control output of NezhaV2 motor M1 to 66 (assuming this is a valid value for speed control)
    nezha_lc.start(nezha_lc.MotorPostion.M1, 66)
    // Display the current absolute position of NezhaV2 motor M1
    basic.showNumber(nezha_lc.readAbsAngle(nezha_lc.MotorPostion.M1))
    // Display the current absolute speed of NezhaV2 motor M1
    // Note: The closing parenthesis for the previous line was missing, added it here
    basic.showNumber(nezha_lc.readSpeed(nezha_lc.MotorPostion.M1))
})