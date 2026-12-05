export interface SmtpExercise {
  id: string;
  title: string;
  prompt: string;
  before: string;
  after: string;
  answer: string;
  hint: string;
  explanation: string;
}

interface SmtpCourse {
  id: string;
  title: string;
  description: string;
  source: string;
  exercises: SmtpExercise[];
}

export const smtpCourses: SmtpCourse[] = [
  {
    id: 'client',
    title: 'Send a message with an SMTP client',
    description: 'Work through the SMTP envelope, message body, and final server response.',
    source: 'https://github.com/emersion/go-smtp/blob/master/example_test.go',
    exercises: [
      {
        id: 'recipient',
        title: 'Set the envelope recipient',
        prompt: 'The sender is already set. Fill in the expression that registers the recipient with the server. Use nil for the optional recipient settings.',
        before: 'func setEnvelope(client *smtp.Client, from, to string) error {\n\tif err := client.Mail(from, nil); err != nil {\n\t\treturn err\n\t}\n\treturn ',
        after: '\n}',
        answer: 'client.Rcpt(to, nil)',
        hint: 'Which client method matches the SMTP command RCPT TO?',
        explanation: 'Rcpt records an envelope recipient. The To header inside the message is separate and does not replace this call.',
      },
      {
        id: 'data',
        title: 'Open the message body',
        prompt: 'The envelope is ready. Fill in the client call that opens a writer for the message body.',
        before: 'func writeBody(client *smtp.Client, message []byte) error {\n\tbody, err := ',
        after: '\n\tif err != nil {\n\t\treturn err\n\t}\n\tif _, err := body.Write(message); err != nil {\n\t\treturn err\n\t}\n\treturn body.Close()\n}',
        answer: 'client.Data()',
        hint: 'The method has the same name as the SMTP DATA command and takes no arguments.',
        explanation: 'Data starts the message phase and returns a writer. The sender writes the message through that writer after the server accepts the DATA command.',
      },
      {
        id: 'finish',
        title: 'Wait for the server’s response',
        prompt: 'The message bytes have been written. Fill in the final call that ends the DATA phase and gives the caller the server’s result.',
        before: 'func sendBody(body io.WriteCloser, message []byte) error {\n\tif _, err := body.Write(message); err != nil {\n\t\treturn err\n\t}\n\treturn ',
        after: '\n}',
        answer: 'body.Close()',
        hint: 'Return the error from closing the message writer. Keep the SMTP connection open.',
        explanation: 'Closing the DATA writer ends the message and reads the server reply. Writing every byte successfully does not yet tell you whether the server accepted the message.',
      },
    ],
  },
  {
    id: 'server',
    title: 'Build a local SMTP server',
    description: 'Give each connection its own session, consume incoming mail, and set a size limit.',
    source: 'https://github.com/emersion/go-smtp/blob/master/example_server_test.go',
    exercises: [
      {
        id: 'session',
        title: 'Create fresh session state',
        prompt: 'Every accepted client needs a new DemoSession. Fill in the return values for a successful call. Assume DemoSession implements smtp.Session.',
        before: 'type DemoBackend struct{}\n\nfunc (*DemoBackend) NewSession(_ *smtp.Conn) (smtp.Session, error) {\n\treturn ',
        after: '\n}',
        answer: '&DemoSession{}, nil',
        hint: 'Return a pointer to a new struct and use nil for the error.',
        explanation: 'NewSession returns a separate session for each accepted client. Session fields can then track the current envelope without sharing it with another client.',
      },
      {
        id: 'consume',
        title: 'Read an incoming message',
        prompt: 'Fill in the standard library call that reads the entire bounded message into memory before Data returns.',
        before: 'func (s *DemoSession) Data(input io.Reader) error {\n\tmessage, err := ',
        after: '\n\tif err != nil {\n\t\treturn err\n\t}\n\ts.received = message\n\treturn nil\n}',
        answer: 'io.ReadAll(input)',
        hint: 'Use the io package helper that returns a byte slice and an error.',
        explanation: 'The server supplies a stream for the message. The Session contract requires consuming that stream before Data returns. This exercise assumes the server sets a message size limit.',
      },
      {
        id: 'size-limit',
        title: 'Limit the message size',
        prompt: 'Fill in the server field that caps each message at one mebibyte. Write the field name only.',
        before: 'func configuredServer(backend smtp.Backend) *smtp.Server {\n\tserver := smtp.NewServer(backend)\n\tserver.Addr = "127.0.0.1:1025"\n\tserver.',
        after: ' = 1 << 20\n\treturn server\n}',
        answer: 'MaxMessageBytes',
        hint: 'The limit is measured in bytes per message. Look for a field with all three of those ideas in its name.',
        explanation: 'MaxMessageBytes limits the size of one message. The loopback address keeps this example local, and the function only configures the server.',
      },
    ],
  },
];
