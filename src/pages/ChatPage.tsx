import ChatWidget from '../components/chat/ChatWidget';
import styles from './ChatPage.module.css';

export default function ChatPage() {
  return (
    <div className={styles.page}>
      <div className="container">
        <header className={styles.header}>
          <p className={styles.eyebrow}>Chat</p>
          <h1 className={styles.title}>Chat with Aria</h1>
          <p className={styles.subtitle}>
            Ask anything. Your conversation is saved to your account, so it survives a page refresh.
          </p>
        </header>
        <ChatWidget />
      </div>
    </div>
  );
}
