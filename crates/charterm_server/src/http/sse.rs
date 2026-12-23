use futures_util::{stream, Stream};
use tokio::sync::watch;

pub fn until_shutdown<S, T>(
    inner: S,
    shutdown_rx: watch::Receiver<bool>,
) -> impl Stream<Item = T> + Send
where
    S: Stream<Item = T> + Send + Unpin + 'static,
    T: Send + 'static,
{
    stream::unfold((inner, shutdown_rx), |(mut s, mut rx)| async move {
        if *rx.borrow() {
            return None;
        }
        let next_item = tokio::select! {
            biased;
            _ = rx.wait_for(|v| *v) => None,
            item = futures_util::StreamExt::next(&mut s) => item,
        };
        next_item.map(|v| (v, (s, rx)))
    })
}

#[cfg(test)]
mod tests {
    use super::until_shutdown;
    use futures_util::{stream, StreamExt};
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::Arc;
    use tokio::sync::watch;

    struct DropFlag(Arc<AtomicBool>);
    impl Drop for DropFlag {
        fn drop(&mut self) {
            self.0.store(true, Ordering::SeqCst);
        }
    }

    #[tokio::test]
    async fn stops_immediately_when_already_shutting_down() {
        let (_tx, rx) = watch::channel(true);
        let mut s = Box::pin(until_shutdown(stream::iter([1, 2, 3]), rx));
        assert_eq!(s.next().await, None);
    }

    #[tokio::test]
    async fn ignores_false_updates_and_drops_inner_on_shutdown() {
        let (tx, rx) = watch::channel(false);
        let dropped = Arc::new(AtomicBool::new(false));
        let flag = DropFlag(Arc::clone(&dropped));
        let inner = Box::pin(stream::unfold((0_u8, flag), |(n, f)| async move {
            if n == 0 {
                Some((1_u8, (1, f)))
            } else {
                std::future::pending::<Option<(u8, (u8, DropFlag))>>().await
            }
        }));

        let mut s = Box::pin(until_shutdown(inner, rx));
        let _ = tx.send(false);
        assert_eq!(s.next().await, Some(1));
        assert!(!dropped.load(Ordering::SeqCst));

        let _ = tx.send(true);
        assert_eq!(s.next().await, None);
        assert!(dropped.load(Ordering::SeqCst));
    }
}
