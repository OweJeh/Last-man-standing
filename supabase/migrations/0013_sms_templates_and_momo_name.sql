-- 0013: SMS templates (3 selectable templates per event) + MoMo sender name

ALTER TABLE payment_submissions
  ADD COLUMN IF NOT EXISTS sender_name TEXT;

CREATE TABLE IF NOT EXISTS sms_templates (
  event_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  description TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  selected_index INTEGER NOT NULL DEFAULT 1 CHECK (selected_index BETWEEN 1 AND 3),
  template_1 TEXT NOT NULL,
  template_2 TEXT NOT NULL,
  template_3 TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE sms_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage sms_templates" ON sms_templates;
CREATE POLICY "Admins manage sms_templates"
  ON sms_templates
  FOR ALL
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

GRANT SELECT, INSERT, UPDATE ON sms_templates TO authenticated;
GRANT ALL ON sms_templates TO service_role;

INSERT INTO sms_templates (event_key, label, description, enabled, selected_index, template_1, template_2, template_3)
VALUES
  (
    'payment_approved',
    'MoMo Payment Approved',
    'Sent to the MoMo number used for payment once admin approves. Placeholders: {name}, {raffle}, {amount}',
    true,
    1,
    'Hi {name}, your MoMo payment of {amount} for {raffle} is APPROVED! Log in now to pick your lucky number and aim for the Top 3. Good luck! - Last Man Standing',
    'Payment confirmed for {name}! Your {amount} entry for {raffle} is verified. Pick your number on the grid now — may you survive to the Top 3! - Last Man Standing',
    '{name}, you are cleared to play! Your {amount} MoMo transfer for {raffle} has been approved. Choose your number now and good luck! - Last Man Standing'
  ),
  (
    'joined_raffle',
    'Joined Raffle (Number Claimed)',
    'Sent to the MoMo number when the player claims their number. Placeholders: {name}, {number}, {raffle}',
    true,
    1,
    'Welcome to {raffle}, {name}! Your lucky number #{number} is locked in. Stay tuned for the live draw — wishing you the best of luck to make the Top 3! - Last Man Standing',
    'You are in, {name}! Number #{number} is officially yours in {raffle}. Watch the live elimination and aim for the Top 3! - Last Man Standing',
    'Confirmed: {name} (#{number}) has entered {raffle}! Keep your eyes on the live draw — wishing you luck to be Last Man Standing! - Last Man Standing'
  ),
  (
    'eliminated',
    'Stage Elimination (Consolation)',
    'Sent when a player is eliminated during a live stage. Placeholders: {name}, {number}, {stage}, {raffle}',
    true,
    1,
    'Tough luck {name} (#{number}) — you were eliminated in {stage} of {raffle}. Thank you for playing! Try again in the next round, your win could be next. - Last Man Standing',
    'Heads up {name}! Your number #{number} bowed out in {stage} of {raffle}. Better luck next time — jump into the next raffle and claim your spot! - Last Man Standing',
    'So close, {name}! #{number} was eliminated in {stage} of {raffle}. Do not give up — enter the next round and bounce back stronger! - Last Man Standing'
  ),
  (
    'winner',
    'Top 3 Winner Congratulations',
    'Sent to 1st, 2nd, and 3rd place winners when Final Six finishes. Placeholders: {name}, {number}, {place}, {prize}, {raffle}',
    true,
    1,
    'CONGRATS {name}! You won {place} in {raffle} (#{number}) — Prize: {prize}! Our team will contact you shortly for MoMo payout. - Last Man Standing',
    'CHAMPION ALERT! {name} (#{number}) finished {place} in {raffle} and won {prize}! Expect our MoMo payout call soon. - Last Man Standing',
    'Big win, {name}! Your number #{number} survived to {place} in {raffle} for {prize}. Payout processing begins shortly! - Last Man Standing'
  ),
  (
    'password_reset',
    'Password Reset OTP',
    'Sent when a user requests a password reset code. Placeholders: {otp}',
    true,
    1,
    'Your Last Man Standing password reset code is {otp}. It expires in 10 minutes. Do not share this code.',
    'LMS Security: Use code {otp} to reset your password. Valid for 10 minutes only. Keep it private.',
    'Password reset verification code: {otp}. Enter this within 10 minutes on Last Man Standing. Ignore if you did not request this.'
  )
ON CONFLICT (event_key) DO NOTHING;

