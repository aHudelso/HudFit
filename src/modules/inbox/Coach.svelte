<script lang="ts">
  import StatusChip from '../../app/StatusChip.svelte';
  import { app } from '../../app/state.svelte.ts';
  import CoachBox from './CoachBox.svelte';
  import SendNow from './SendNow.svelte';
</script>

<p class="muted">Your conversations with {app.assistant} about training, food and your plan, from every screen. Ideas for the app itself go in the <a href="#/inbox">{app.assistant} inbox</a>.</p>
<SendNow threads={app.coachThreads} />
<StatusChip />
<CoachBox from="coach" title="New message" />
{#if !app.coachThreads.length}<p class="card muted">No messages yet. You can also write to {app.assistant} from Today, Workout, Nutrition, Progress, Goals and About me.</p>{/if}
