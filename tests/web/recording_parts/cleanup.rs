#[tokio::test]
async fn cleanup_recovery_takes_priority_over_delivery() {
    let (base, server, path, client, cookie) = recorded_server("cleanup-recovery").await;
    let interview = start_interview(&client, &base, &cookie).await;
    insert_recording(&path, "rec-mine", &interview, "cleanup_failed");
    run(
        &path,
        "UPDATE recordings SET error = 'drive_failed', delete_error = 'cleanup_failed',
             expires_at = 99999999999 WHERE id = 'rec-mine'",
        [],
    );
    let detail = get(&client, &format!("{base}/api/recordings/rec-mine"), &cookie).await;
    let detail = detail.json::<Value>().await.unwrap();
    assert_eq!(detail["error"], "cleanup_failed");
    assert_eq!(detail["recovery"], "delete_by_hand");
    server.shutdown().await;
    remove_database(path).await;
}
