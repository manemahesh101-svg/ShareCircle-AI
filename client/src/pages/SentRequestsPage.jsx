import RequestsListView from '../components/RequestsListView';

export default function SentRequestsPage() {
  return (
    <RequestsListView
      mode="sent"
      title="Sent Requests"
      subtitle="Track borrowing requests you have sent to neighbors and check approval status."
    />
  );
}
