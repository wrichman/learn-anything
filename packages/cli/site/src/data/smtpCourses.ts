export interface SmtpExercise {
  id: string;
  title: string;
  prompt: string;
  concept: string;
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
        concept: "SMTP has an envelope and a message. The envelope tells the mail server where to deliver the message. Headers such as To are part of the message that people read. Before writing the message, the client must set both ends of the envelope.",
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
        concept: "An SMTP client sets up the envelope before transferring the message. Once the server is ready to receive data, the client gets a writer for the bytes that make up the message.",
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
        concept: "A successful write tells you that the client handed off the bytes. The server can still reject the message after it receives the end marker. Your code needs to return the result of that final exchange.",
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
        concept: "The server keeps client state inside a session. That lets two connections progress independently through their sender, recipient, and message steps.",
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
        concept: "The server passes message bytes to the session as a stream. The session must read the stream while it is handling the message, so it can return a useful success or error result.",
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
        concept: "A server needs a clear upper bound on incoming messages. A size limit keeps a client from forcing the application to hold an unexpectedly large body in memory.",
        before: 'func configuredServer(backend smtp.Backend) *smtp.Server {\n\tserver := smtp.NewServer(backend)\n\tserver.Addr = "127.0.0.1:1025"\n\tserver.',
        after: ' = 1 << 20\n\treturn server\n}',
        answer: 'MaxMessageBytes',
        hint: 'The limit is measured in bytes per message. Look for a field with all three of those ideas in its name.',
        explanation: 'MaxMessageBytes limits the size of one message. The loopback address keeps this example local, and the function only configures the server.',
      },
    ],
  },
];
