import RequestsListView from '../components/RequestsListView';

export default function ReceivedRequestsPage() {
  return (
    <RequestsListView
      mode="received"
      title="Received Requests"
      subtitle="Review incoming borrowing requests for your listed items and accept or reject them."
    />
  );
}
