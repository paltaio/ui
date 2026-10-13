<script lang="ts">
	import * as Resizable from './index.js';
</script>

<!-- A 2s panel duration token and a 10s outer panel, to tell which one the nested panel takes. -->
<div style="inline-size: 401px; block-size: 301px; --palta-duration-panel: 2s">
	<Resizable.Group data-testid="group">
		<Resizable.Panel minSize={200} unit="px" duration={10000} data-testid="outer">
			<Resizable.Group direction="vertical">
				<Resizable.Panel><pre>deploy.ts</pre></Resizable.Panel>
				<Resizable.Handle aria-label="Resize terminal" />
				<Resizable.Panel
					defaultSize={60}
					minSize={20}
					maxSize={200}
					unit="px"
					collapsible
					data-testid="terminal"
				>
					<pre>$ tail -f /var/log/deploy.log</pre>
				</Resizable.Panel>
			</Resizable.Group>
		</Resizable.Panel>
		<Resizable.Handle aria-label="Resize details" />
		<Resizable.Panel defaultSize={150} minSize={100} maxSize={250} unit="px">
			<p>Details</p>
		</Resizable.Panel>
	</Resizable.Group>
</div>
