// DOM Elements
const logWeightButtons = document.querySelectorAll(
	'button[aria-controls="weightFormDialog"]',
);
const accountButton = document.getElementById("signinbutton");
const openSigninButton = document.getElementById("openSigninButton");
const cancelSigninButton = document.getElementById("cancelSigninButton");
const settingsButton = document.getElementById("settingsButton");
const settingsDialog = document.getElementById("settingsDialog");
const settingsDialogTitle = document.getElementById("settingsDialogTitle");
const settingsMain = document.getElementById("settingsMain");
const closeSettingsButton = document.getElementById("closeSettingsButton");
const darkModeSwitch = document.getElementById("darkModeSwitch");
const sid_progress = document.getElementById("sid_progress");
const sid_words = document.getElementById("sid_words");
const welcomeText = document.getElementById("welcomeText");
const recordList = document.getElementById("recordList");
const submitButton = document.getElementById("submitButton");
const cancelWeightButton = document.getElementById("cancelWeightButton");
const weightForm = document.getElementById("weightForm");
const weightFormDialog = document.getElementById("weightFormDialog");
const weightInput = document.getElementById("weightInput");
const weightFormNotice = document.getElementById("weightFormNotice");
const weightSaveToast = document.getElementById("weightSaveToast");
const signindialog = document.getElementById("signindialog");
const signinNotice = document.getElementById("signinNotice");
const GraphTabs = document.getElementById("GraphTabs");
const graphPlot = document.querySelector(".tracker-plot");
const graphOptionsButton = document.getElementById("graphOptionsButton");
const graphOptionsDialog = document.getElementById("graphOptionsDialog");
const graphPointsSwitch = document.getElementById("graphPointsSwitch");
const graphSmoothingSwitch = document.getElementById("graphSmoothingSwitch");
const graphTimeline = document.getElementById("graphTimeline");
const graphTimelineTrack = document.getElementById("graphTimelineTrack");
const graphTimelineStart = document.getElementById("graphTimelineStart");
const graphTimelineEnd = document.getElementById("graphTimelineEnd");
const graphTimelineStartLabel = document.getElementById(
	"graphTimelineStartLabel",
);
const graphTimelineEndLabel = document.getElementById("graphTimelineEndLabel");
const loadingText = document.getElementById("loadingtext");
const loadingTextLines = Array.from(loadingText?.children ?? []);
const competitionSelect = document.getElementById("competitionSelect");
const competitionNotice = document.getElementById("competitionNotice");
const competitionForm = document.getElementById("competitionForm");
const competitionFriends = document.getElementById("competitionFriends");
const competitionFriendsNotice = document.getElementById(
	"competitionFriendsNotice",
);
const competitionFriendRows = document.getElementById("competitionFriendRows");
const competitionName = document.getElementById("competitionName");
const competitionStartDate = document.getElementById("competitionStartDate");
const competitionFormNotice = document.getElementById("competitionFormNotice");
const createCompetitionButton = document.getElementById(
	"createCompetitionButton",
);
const newCompetitionButton = document.getElementById("newCompetitionButton");

// Global state
const appVersion = document.documentElement.dataset.appVersion;
const chartModeKey = "weight.chartMode";
const graphOptionsKey = "weight.graphOptions";
const graphOptionsPulseDuration = 44;
const graphOptionsHighlightPulseDuration = 44;
let GLOBALmode = "Absolute";
const pocketBase = siteDisabled
	? null
	: new PocketBase("https://joemt-weight.fly.dev/");
const legacyGuestId = "soavzbhd6bu6y5r";
const competitionTimeZone = "Europe/Berlin";
const berlinCalendar = new Intl.DateTimeFormat("en-GB", {
	timeZone: competitionTimeZone,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});
const berlinTime = new Intl.DateTimeFormat("en-GB", {
	timeZone: competitionTimeZone,
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
});
const competitionDateLabel = new Intl.DateTimeFormat("en-GB", {
	timeZone: competitionTimeZone,
	year: "numeric",
	month: "short",
	day: "numeric",
});
const competitionTickLabel = new Intl.DateTimeFormat("en-GB", {
	timeZone: competitionTimeZone,
	month: "short",
	day: "2-digit",
});
const graphTimelineDateLabel = new Intl.DateTimeFormat("en-GB", {
	dateStyle: "medium",
});
const participantNames = new Intl.ListFormat("en-GB");
let chartInstance = null;
let chartReady = false;
let graphTimelineDrag;
let graphZoomFrame;
let currentUser = {};
let trackerStarted = false;
let GLOBALWeightData = [];
let showGraphPoints = true;
let smoothGraph = false;
let competitions = [];
let preferredCompetitionId;
let competitionsRequest = 0;
let competitionFriendsRequest = 0;
let weightsRequest = 0;
let competitionListFailed = false;
let competitionScopeReady = false;
let weightsNotice = "";
let weightSaveToastTimeout;

// NEW: remember which participants are hidden on the graph (persisted)
let GLOBALHiddenSeries = new Set();

function vibrateFeedback(duration = 10) {
	if (navigator.userActivation?.hasBeenActive !== false)
		navigator.vibrate?.(duration);
}

function animateExit(
	element,
	dismiss,
	{ property = "transform", value = "translateX(1.5rem)", duration = 160 } = {},
) {
	if (element.inert) return;
	if (
		matchMedia("(prefers-reduced-motion: reduce)").matches ||
		!element.animate
	) {
		dismiss();
		return;
	}

	const styles = getComputedStyle(element);
	const start = { opacity: styles.opacity, [property]: styles[property] };
	element.inert = true;
	const animation = element.animate(
		[start, { opacity: 0, [property]: value }],
		{
			duration,
			easing: "cubic-bezier(0.3, 0, 1, 1)",
			fill: "forwards",
		},
	);
	const finish = () => {
		element.inert = false;
		dismiss();
		animation.cancel();
	};
	void animation.finished.then(finish, finish);
}

function dismissDialog(dialog, afterClose) {
	if (!dialog.open) {
		afterClose?.();
		return;
	}

	const motion =
		dialog === graphOptionsDialog
			? { property: "scale", value: "0.94", duration: 120 }
			: undefined;
	animateExit(
		dialog,
		() => {
			dialog.close();
			afterClose?.();
		},
		motion,
	);
}

function handleDialogBack(dialog, goBack) {
	const onBack = (event) => {
		event.preventDefault();
		goBack();
	};
	dialog.addEventListener("cancel", onBack);
	dialog.addEventListener("keydown", (event) => {
		if (event.key === "Escape") onBack(event);
	});
}

function toggleHiddenParticipant(id) {
	if (GLOBALHiddenSeries.has(id)) GLOBALHiddenSeries.delete(id);
	else GLOBALHiddenSeries.add(id);
}

async function tryRestoreAuth() {
	let user;
	try {
		if (pocketBase.authStore.record?.id === legacyGuestId) {
			pocketBase.authStore.clear();
		}
		if (pocketBase.authStore.token) {
			const session = await pocketBase.collection("fat_users").authRefresh();
			user = session.record;
			if (!user?.id)
				throw new Error("PocketBase did not return an authenticated account.");
		}
	} catch (error) {
		if (error.status === 401 || error.status === 403) {
			pocketBase.authStore.clear();
		} else {
			setSigninDialogMode(
				"signin",
				"Couldn’t reconnect. Reload the page to retry your saved session.",
			);
			return;
		}
	}
	if (user?.id === legacyGuestId) {
		pocketBase.authStore.clear();
		user = undefined;
	}
	startTracker(user);
}

async function signIn(username, password) {
	if (!username || !password || sid_progress.style.display === "block") return;
	setSigninDialogMode("loading");
	const started = performance.now();
	try {
		const session = await pocketBase
			.collection("fat_users")
			.authWithPassword(username, password);
		if (!session.record?.id)
			throw new Error("PocketBase did not return an authenticated account.");
		if (session.record.id === legacyGuestId) {
			pocketBase.authStore.clear();
			setSigninDialogMode("signin", "Use your own account to sign in.");
			return;
		}
	} catch (error) {
		console.error("Error during sign in:", error);
		const credentialError = [400, 401, 403].includes(error.status);
		setSigninDialogMode(
			"signin",
			credentialError
				? "Couldn’t sign in. Check your username or password and try again."
				: "Couldn’t sign in. Try again.",
		);
		return;
	}
	const remaining = 600 - (performance.now() - started);
	if (remaining > 0)
		await new Promise((resolve) => setTimeout(resolve, remaining));
	window.location.reload();
}

function startTracker(user) {
	trackerStarted = true;
	currentUser = user ?? {};
	const signedIn = isParticipantAccount();
	if (signedIn) updateWelcomeTextAndWords();
	else welcomeText.textContent = "Hello Guest";
	setSigninDialogMode("closed");
	logWeightButtons.forEach((button) => {
		button.hidden = !signedIn;
		button.disabled = !signedIn;
	});
	openSigninButton.hidden = signedIn;
	accountButton.disabled = false;
	accountButton.querySelector("i").textContent = signedIn ? "logout" : "login";
	accountButton.querySelector("span").textContent = signedIn ? "Sign Out" : "Sign In";
	void loadTracker();
}

function signOut() {
	pocketBase.authStore.clear();
	window.location.reload();
}

function showSigninForm() {
	if (settingsDialog.open) settingsDialog.close();
	setSigninDialogMode("signin");
}

function cancelSignin() {
	if (sid_progress.style.display === "block") return;
	if (trackerStarted) {
		setSigninDialogMode("closed");
	} else {
		pocketBase.authStore.clear();
		startTracker();
	}
}

function updateWelcomeTextAndWords() {
	welcomeText.innerText = `Hello ${currentUser.username}`;

	// Check if the user is a physicist
	if (currentUser.is_physicist) {
		// Replace all occurrences of "weight" with "mass"
		const walker = document.createTreeWalker(
			document.body,
			NodeFilter.SHOW_TEXT,
		);
		let node;
		while ((node = walker.nextNode())) {
			node.textContent = node.textContent.replace(/\bweight\b/gi, "Mass");
		}
	} else {
		// Replace all occurrences of "mass" with "weight"
		const walker = document.createTreeWalker(
			document.body,
			NodeFilter.SHOW_TEXT,
		);
		let node;
		while ((node = walker.nextNode())) {
			node.textContent = node.textContent.replace(/\bMass\b/gi, "Weight");
		}
	}
}

function renderSignInForm() {
	document.getElementById("signinForm").addEventListener("submit", (event) => {
		event.preventDefault();
		const username = document.getElementById("usernameInput").value;
		const password = document.getElementById("passwordInput").value;
		void signIn(username, password);
	});
	openSigninButton.addEventListener("click", showSigninForm);
	accountButton.addEventListener("click", () => {
		if (isParticipantAccount()) signOut();
		else showSigninForm();
	});
	cancelSigninButton.addEventListener("click", cancelSignin);
	handleDialogBack(signindialog, cancelSignin);
}

function berlinDay(date) {
	const parts = Object.fromEntries(
		berlinCalendar.formatToParts(date).map(({ type, value }) => [type, value]),
	);
	return `${parts.year}-${parts.month}-${parts.day}`;
}

function startDay(competition) {
	return competition.start_date.slice(0, 10);
}

function competitionStart(competition) {
	const midnightUtc = new Date(`${startDay(competition)}T00:00:00Z`);
	// Berlin still uses the local midnight offset at 00:00 UTC on clock-change days.
	const [hours, minutes, seconds] = berlinTime
		.format(midnightUtc)
		.split(":")
		.map(Number);
	return new Date(
		midnightUtc.getTime() - (hours * 3600 + minutes * 60 + seconds) * 1000,
	);
}

function isParticipantAccount() {
	return Boolean(currentUser.id);
}

function selectedCompetition() {
	return competitions.find(
		(competition) => competition.id === preferredCompetitionId,
	);
}

function competitionSelectionKey() {
	return `weight.selectedCompetition.${currentUser.id}`;
}

function rememberCompetition(id) {
	preferredCompetitionId = id;
	if (isParticipantAccount())
		localStorage.setItem(competitionSelectionKey(), id);
}

function participantName(competition, id) {
	return (
		competition.expand?.participants?.find((user) => user.id === id)
			?.username ?? (id === currentUser.id ? currentUser.username : "Friend")
	);
}

function matchAnyId(field, ids) {
	return ids
		.map((id) => pocketBase.filter(`${field} = {:id}`, { id }))
		.join(" || ");
}

function showNotice(element, message) {
	element.textContent = message;
	element.hidden = !message;
}

function saveResultIsUncertain(error) {
	return !error.status || error.status === 408 || error.status >= 500;
}

function displayStartDate(competition) {
	return competitionDateLabel.format(
		new Date(`${startDay(competition)}T00:00:00Z`),
	);
}

function renderCompetitionOptions() {
	const signedIn = isParticipantAccount();
	const options = [new Option(signedIn ? "All Friends" : "No competition", "")];
	const duplicates = new Map();
	for (const competition of competitions) {
		const friends = competition.participants.filter(
			(id) => id !== currentUser.id,
		);
		const title =
			competition.name ||
			participantNames.format(
				friends.map((id) => participantName(competition, id)),
			) ||
			"Competition";
		const label = `${title} · ${displayStartDate(competition)}`;
		const count = (duplicates.get(label) ?? 0) + 1;
		duplicates.set(label, count);
		options.push(
			new Option(count > 1 ? `${label} (${count})` : label, competition.id),
		);
	}
	competitionSelect.disabled = !signedIn && !competitions.length;
	competitionSelect.replaceChildren(...options);
	competitionSelect.value = selectedCompetition()?.id ?? "";
}

async function loadCompetitions() {
	const publicOnly = !isParticipantAccount();
	const request = ++competitionsRequest;
	try {
		const records = await pocketBase.collection("competitions").getFullList({
			sort: "-start_date,created,id",
			expand: "participants",
			...(publicOnly && { filter: "public = true" }),
			requestKey: null,
		});
		if (request !== competitionsRequest) return;
		competitionListFailed = false;
		const previous = selectedCompetition();
		competitions = publicOnly
			? records.filter((competition) => competition.public === true)
			: records;
		// An empty ID is the visitor's choice to view outside a competition.
		if (publicOnly && preferredCompetitionId !== "" && !selectedCompetition()) {
			preferredCompetitionId = competitions[0]?.id;
		}
		renderCompetitionOptions();
		const current = selectedCompetition();
		const scopeChanged =
			previous?.id !== current?.id ||
			previous?.participants.join() !== current?.participants.join() ||
			previous?.start_date !== current?.start_date;
		if (competitionScopeReady && scopeChanged)
			await refreshCompetitionWeights();
		else renderCompetitionNotice();
	} catch (error) {
		if (request !== competitionsRequest) return;
		competitionListFailed = true;
		renderCompetitionOptions();
		renderCompetitionNotice();
		console.error("Error loading competitions:", error);
	}
}

function selectedFriends() {
	return [...competitionFriends.querySelectorAll("input:checked")].map(
		(input) => input.value,
	);
}

function showCompetitionPage(show) {
	settingsMain.hidden = show;
	competitionForm.hidden = !show;
	settingsDialogTitle.textContent = show ? "New Competition" : "Settings";
	settingsDialog.classList.toggle("settings-returning", !show);
	settingsDialog.scrollTop = 0;
	(show ? closeSettingsButton : newCompetitionButton).focus({
		preventScroll: true,
	});
}

function dismissCompetitionPage() {
	animateExit(competitionForm, () => showCompetitionPage(false));
}

async function openCompetitionForm() {
	const request = ++competitionFriendsRequest;
	const friends = [...new Set(currentUser.friends ?? [])].filter(
		(id) => id !== currentUser.id && id !== legacyGuestId,
	);
	competitionFriends.style.setProperty(
		"--competition-friend-count",
		String(Math.max(1, friends.length)),
	);
	competitionFriends.scrollTop = 0;
	competitionFriendRows.replaceChildren();
	competitionName.value = "";
	competitionStartDate.value = berlinDay(new Date());
	createCompetitionButton.disabled = true;
	showNotice(competitionFormNotice, "");
	showNotice(
		competitionFriendsNotice,
		friends.length
			? "Loading friends…"
			: "No friends are available to compete with.",
	);
	showCompetitionPage(true);
	if (!friends.length) return;

	try {
		const records = await pocketBase.collection("fat_users").getFullList({
			filter: matchAnyId("id", friends),
			sort: "username",
			fields: "id,username",
		});
		if (request !== competitionFriendsRequest || competitionForm.hidden) return;
		competitionFriendRows.replaceChildren(
			...records.map((friend) => {
				const label = document.createElement("label");
				label.className = "competition-friend";
				const checkbox = document.createElement("input");
				checkbox.type = "checkbox";
				checkbox.value = friend.id;
				const name = document.createElement("span");
				name.textContent = friend.username;
				label.append(checkbox, name);
				return label;
			}),
		);
		showNotice(
			competitionFriendsNotice,
			records.length ? "" : "No friends are available to compete with.",
		);
	} catch (error) {
		if (
			error.isAbort ||
			request !== competitionFriendsRequest ||
			competitionForm.hidden
		)
			return;
		showNotice(
			competitionFriendsNotice,
			"Couldn’t load your friends. Reopen the form to try again.",
		);
		console.error("Error loading friends:", error);
	}
}

async function createCompetition(event) {
	event.preventDefault();
	if (
		competitionForm.inert ||
		createCompetitionButton.disabled ||
		!isParticipantAccount()
	)
		return;
	const friends = selectedFriends();
	if (!friends.length) return;
	createCompetitionButton.disabled = true;
	closeSettingsButton.disabled = true;
	showNotice(competitionFormNotice, "Creating competition…");
	let record;
	try {
		record = await pocketBase.collection("competitions").create(
			{
				participants: [currentUser.id, ...friends],
				name: competitionName.value.trim(),
				start_date: `${competitionStartDate.value} 00:00:00.000Z`,
			},
			{ expand: "participants" },
		);
		if (
			!record?.id ||
			!Array.isArray(record.participants) ||
			!record.start_date
		) {
			throw new Error("PocketBase did not return a saved competition.");
		}
	} catch (error) {
		showNotice(
			competitionFormNotice,
			saveResultIsUncertain(error)
				? "Couldn’t confirm the competition was created. Check the competition list before trying again."
				: "Couldn’t create the competition. Check the start date and participants, then try again.",
		);
		console.error("Error creating competition:", error);
		return;
	} finally {
		createCompetitionButton.disabled = !selectedFriends().length;
		closeSettingsButton.disabled = false;
	}
	competitions = [
		record,
		...competitions.filter((competition) => competition.id !== record.id),
	];
	rememberCompetition(record.id);
	renderCompetitionOptions();
	dismissCompetitionPage();
	vibrateFeedback(20);
	await Promise.all([refreshCompetitionWeights(), loadCompetitions()]);
}

async function refreshCompetitionWeights() {
	GLOBALWeightData = [];
	weightsNotice = "Loading weigh-ins…";
	updateCharts();
	await loadWeights();
}

function renderCompetitionNotice() {
	const competition = selectedCompetition();
	let message = weightsNotice;
	if (!message && !competition && competitionListFailed) {
		message = "Couldn’t load competitions. Reload the page to try again.";
	}
	if (!message && !competition && !isParticipantAccount()) {
		message = competitions.length
			? "Select a public competition in Settings to view its weigh-ins."
			: "No public competitions are available.";
	}
	if (!message && competition) {
		if (startDay(competition) > berlinDay(new Date())) {
			message = `This competition starts on ${displayStartDate(competition)}.`;
		} else {
			const logged = new Set(GLOBALWeightData.map((weight) => weight.user));
			const waiting = competition.participants.filter((id) => !logged.has(id));
			if (waiting.length) {
				const names = waiting.map((id) => participantName(competition, id));
				message = `Waiting for ${participantNames.format(names)} to log a first weigh-in.`;
			}
		}
	}
	showNotice(competitionNotice, message);
}

function weighInDate(record, competition) {
	if (!competition && record.date) {
		const date = new Date(record.date.replace(" ", "T"));
		if (Number.isFinite(date.getTime())) return date;
	}
	return new Date(record.created?.replace(" ", "T"));
}

async function loadWeights() {
	if (!competitionScopeReady) return;
	const request = ++weightsRequest;
	const competition = selectedCompetition();
	const participants =
		competition?.participants ??
		(isParticipantAccount()
			? [...new Set([...(currentUser.friends ?? []), currentUser.id])]
			: []);
	try {
		const participantFilter = matchAnyId("user", participants);
		const filter = competition
			? pocketBase.filter(`(${participantFilter}) && created >= {:start}`, {
					start: competitionStart(competition),
				})
			: participantFilter;
		const weights = participants.length
			? await pocketBase.collection("weights").getFullList({
					sort: "-created,-id",
					expand: "user",
					filter,
					requestKey: null,
				})
			: [];
		if (request !== weightsRequest) return;
		weightsNotice = "";
		GLOBALWeightData = weights
			.filter((weight) => weight.expand?.user)
			.map((weight) => ({
				...weight,
				recordedAt: weighInDate(weight, competition),
			}))
			.filter((weight) => Number.isFinite(weight.recordedAt.getTime()))
			.sort((a, b) => b.recordedAt - a.recordedAt);
		updateCharts();
	} catch (error) {
		if (request !== weightsRequest) return;
		weightsNotice = "Couldn’t load weigh-ins. Reload the page to try again.";
		renderCompetitionNotice();
		console.error("Error loading weights:", error);
	}
}

async function loadTracker() {
	void loadChartScripts();
	const signedIn = isParticipantAccount();
	newCompetitionButton.hidden = !signedIn;
	if (signedIn) {
		preferredCompetitionId =
			localStorage.getItem(competitionSelectionKey()) ?? "";
	}
	await loadCompetitions();
	if (signedIn && preferredCompetitionId && competitionListFailed) return;
	pocketBase
		.collection("competitions")
		.subscribe("*", () => loadCompetitions())
		.catch((error) => {
			console.error("Error subscribing to competitions:", error);
		});
	competitionScopeReady = true;
	document.getElementById("competitionControls").hidden = false;
	if (signedIn) {
		pocketBase
			.collection("weights")
			.subscribe("*", loadWeights)
			.catch((error) => {
				console.error("Error subscribing to weights:", error);
			});
	}
	weightsNotice = "Loading weigh-ins…";
	renderCompetitionNotice();
	await loadWeights();
}

async function loadChartScripts() {
	try {
		const urls = [
			"https://cdn.jsdelivr.net/npm/chart.js@4.6.2",
			"https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns@3.0.0",
			"https://cdn.jsdelivr.net/npm/chartjs-plugin-annotation@3.1.0",
		];
		await Promise.all(
			urls.map(
				(src) =>
					new Promise((resolve, reject) => {
						const script = document.createElement("script");
						// Download together, then execute in dependency order.
						script.async = false;
						script.crossOrigin = "anonymous";
						script.src = src;
						script.onload = resolve;
						script.onerror = () => reject(new Error(`Couldn’t load ${src}`));
						document.head.append(script);
					}),
			),
		);
		chartReady = true;
		updateCharts();
	} catch (error) {
		chartReady = false;
		showNotice(
			document.getElementById("chartNotice"),
			"Couldn’t load the graph. Reload the page to try again.",
		);
		console.error("Error loading the graph:", error);
	}
}

function groupWeights(weights) {
	const groups = new Map();
	for (const weight of weights) {
		const user = weight.expand.user;
		if (!groups.has(user.id)) groups.set(user.id, { user, records: [] });
		groups.get(user.id).records.push(weight);
	}
	return [...groups.values()].sort(
		(a, b) =>
			Number(b.user.id === currentUser.id) -
			Number(a.user.id === currentUser.id),
	);
}

function goalProgress(weight, baseline, goal) {
	return goal === baseline
		? 0
		: ((weight - baseline) / (goal - baseline)) * 100;
}

function renderRecordList(groups, competition) {
	const timeZone = competition ? competitionTimeZone : undefined;
	const dateOptions = {
		day: "2-digit",
		month: "long",
		timeZone,
	};
	const dateFormat = new Intl.DateTimeFormat("en-GB", dateOptions);
	const dateWithYearFormat = new Intl.DateTimeFormat("en-GB", {
		...dateOptions,
		year: "numeric",
	});
	const yearFormat = new Intl.DateTimeFormat("en-GB", {
		timeZone,
		year: "numeric",
	});
	const currentYear = yearFormat.format(new Date());
	recordList.innerHTML = groups
		.map(({ user, records }) => {
			const startingWeight = records[records.length - 1].weight;
			const currentWeight = records[0].weight;
			const weightLost = (startingWeight - currentWeight).toFixed(1);
			const progress = goalProgress(
				currentWeight,
				startingWeight,
				user.goal,
			).toFixed(1);
			const height = user.height_cm;
			const bmi = height
				? (currentWeight / (height / 100) ** 2).toFixed(1)
				: "—";
			const entries = records
				.map((record, index) => {
					const date = record.recordedAt;
					const format =
						yearFormat.format(date) === currentYear
							? dateFormat
							: dateWithYearFormat;
					return `
          <li class="weigh-in-row${index === 0 ? " latest-weigh-in" : ""}">
            <span>${format.format(date)}</span>
            <span>${record.weight}kg</span>
          </li>`;
				})
				.join("");

			return `<article class="record-group">
  <h3>
    <progress class="max" value="${progress}" max="100" aria-hidden="true"></progress>
    <span class="record-title-name"></span>
    <span class="record-title-weight">${currentWeight} kg</span>
  </h3>
  <div class="record-summary">
    <div>Goal: ${startingWeight} to ${user.goal}kg (Lose ${(startingWeight - user.goal).toFixed(1)}kg)</div>
    <div>Lost: ${weightLost}kg</div>
    <div>Left: ${(currentWeight - user.goal).toFixed(1)}kg</div>
    <div>BMI: ${bmi}kg/m² <a target="_blank" rel="noopener" style="text-decoration: underline;" href="https://www.calculator.net/bmi-calculator.html?cheightmeter=${height}&ckg=${currentWeight}&printit=0&ctype=metric&x=Calculate">More Info</a></div>
    <div>Height: ${height}cm</div>
    <div class="record-progress">${progress}%<progress value="${progress}" max="100" class="large"></progress></div>
  </div>
  <ul class="record-entries">
    ${entries}
  </ul>
</article>`;
		})
		.join("");
	recordList.querySelectorAll(".record-title-name").forEach((name, index) => {
		name.textContent = groups[index].user.username;
	});
}

function createDatasets(groups, mode, darkMode) {
	const colors = darkMode
		? ["#9696ff", "#65a6ff", "#ff7878", "#72ed72", "#37c985"]
		: ["#0000ff", "#0964ed", "#ff0000", "#00ff00", "#00b350"];
	return groups.map(({ user, records }) => {
		const baseline = records[records.length - 1].weight;
		let hash = 0;
		for (const char of user.username)
			hash = (hash * 31 + char.charCodeAt(0)) | 0;

		const data = records
			.slice()
			.reverse()
			.filter((record) => !smoothGraph || !record.hidden)
			.map((record) => {
				let y = record.weight;
				if (mode === "Relative") y = record.weight - baseline;
				if (mode === "Progress")
					y = goalProgress(record.weight, baseline, user.goal);
				return { x: record.recordedAt, y };
			});

		return {
			participantId: user.id,
			label: user.username,
			data,
			borderColor: colors[Math.abs(hash) % colors.length],
			fill: false,
			hidden: GLOBALHiddenSeries.has(user.id),
		};
	});
}

function goalLines(groups, competition, mode, darkMode) {
	const ownRecords = groups.find(
		(group) => group.user.id === currentUser.id,
	)?.records;
	const records = ownRecords ?? (competition ? [] : GLOBALWeightData);
	if (!records.length) return {};

	const baseline = records[records.length - 1].weight;
	const goal =
		currentUser.goal || Math.min(...groups.map(({ user }) => user.goal || 0));
	const start = mode === "Absolute" ? baseline : 0;
	const target =
		mode === "Progress" ? 100 : mode === "Relative" ? goal - baseline : goal;
	const beyondGoal = mode === "Progress" ? { yMin: target } : { yMax: target };
	const color = darkMode ? "255,255,255" : "0,0,0";
	return {
		lineStart: {
			type: "line",
			yMin: start,
			yMax: start,
			adjustScaleRange: false,
			borderColor: `rgba(${color},0.2)`,
			borderWidth: 2,
		},
		goalLine: {
			type: "line",
			yMin: target,
			yMax: target,
			adjustScaleRange: false,
			borderColor: `rgba(${color},0.8)`,
			borderWidth: 2,
			borderDash: [5, 5],
		},
		goalArea: {
			type: "box",
			...beyondGoal,
			adjustScaleRange: false,
			drawTime: "beforeDatasetsDraw",
			borderWidth: 0,
			backgroundColor: `rgba(${color},${darkMode ? 0.08 : 0.25})`,
		},
	};
}

function timelineBounds() {
	return {
		min: graphTimelineStart.valueAsNumber,
		max: graphTimelineEnd.valueAsNumber,
	};
}

function timelineMinimumSpan() {
	return Math.max(1, (graphTimelineEnd.max - graphTimelineStart.min) / 1000);
}

function renderGraphTimeline() {
	const min = Number(graphTimelineStart.min);
	const max = Number(graphTimelineEnd.max);
	const { min: start, max: end } = timelineBounds();
	const width = max - min;
	graphTimelineTrack.style.setProperty(
		"--timeline-start",
		`${((start - min) / width) * 100}%`,
	);
	graphTimelineTrack.style.setProperty(
		"--timeline-end",
		`${((max - end) / width) * 100}%`,
	);
	const formatter = selectedCompetition()
		? competitionDateLabel
		: graphTimelineDateLabel;
	const startLabel = formatter.format(start);
	const endLabel = formatter.format(end);
	graphTimelineStartLabel.textContent = startLabel;
	graphTimelineEndLabel.textContent = endLabel;
	graphTimelineStart.setAttribute("aria-valuetext", startLabel);
	graphTimelineEnd.setAttribute("aria-valuetext", endLabel);
}

function syncGraphTimeline() {
	const min = GLOBALWeightData.at(-1)?.recordedAt.getTime();
	const max = GLOBALWeightData[0]?.recordedAt.getTime();
	if (min === max) {
		graphTimeline.hidden = true;
		graphTimelineDrag = undefined;
		return {};
	}

	const previousMin = Number(graphTimelineStart.min);
	const previousMax = Number(graphTimelineEnd.max);
	if (!graphTimeline.hidden && min === previousMin && max === previousMax)
		return timelineBounds();

	// Keep an edge anchored to the full extent when new data arrives there.
	const previous = timelineBounds();
	const start =
		graphTimeline.hidden || previous.min === previousMin
			? min
			: Math.max(min, previous.min);
	const end =
		graphTimeline.hidden || previous.max === previousMax
			? max
			: Math.min(max, previous.max);
	graphTimelineStart.min = graphTimelineEnd.min = min;
	graphTimelineStart.max = graphTimelineEnd.max = max;
	const keepZoom = end - start >= timelineMinimumSpan();
	graphTimelineStart.valueAsNumber = keepZoom ? start : min;
	graphTimelineEnd.valueAsNumber = keepZoom ? end : max;
	graphTimeline.hidden = false;
	graphTimelineDrag = undefined;
	renderGraphTimeline();
	return timelineBounds();
}

function updateGraphZoom() {
	renderGraphTimeline();
	if (graphZoomFrame !== undefined) return;
	graphZoomFrame = requestAnimationFrame(() => {
		graphZoomFrame = undefined;
		if (graphTimeline.hidden) return;
		Object.assign(chartInstance.options.scales.x, timelineBounds());
		chartInstance.update("none");
	});
}

function setTimelineStart(value) {
	graphTimelineStart.valueAsNumber = Math.min(
		value,
		graphTimelineEnd.valueAsNumber - timelineMinimumSpan(),
	);
}

function setTimelineEnd(value) {
	graphTimelineEnd.valueAsNumber = Math.max(
		value,
		graphTimelineStart.valueAsNumber + timelineMinimumSpan(),
	);
}

function initGraphTimeline() {
	const startHandle = graphTimelineStart.parentElement;
	const endHandle = graphTimelineEnd.parentElement;
	graphTimelineStart.addEventListener("input", () => {
		setTimelineStart(graphTimelineStart.valueAsNumber);
		updateGraphZoom();
	});
	graphTimelineEnd.addEventListener("input", () => {
		setTimelineEnd(graphTimelineEnd.valueAsNumber);
		updateGraphZoom();
	});
	graphTimelineTrack.addEventListener("pointerdown", (event) => {
		const { target, button, isPrimary, pointerId, clientX } = event;
		if (button !== 0 || !isPrimary || target === graphTimelineTrack) return;
		event.preventDefault();
		target.querySelector("input")?.focus({ preventScroll: true });
		const width = graphTimelineTrack.getBoundingClientRect().width;
		graphTimelineDrag = {
			target,
			pointerId,
			x: clientX,
			width,
			...timelineBounds(),
		};
		target.setPointerCapture(pointerId);
	});
	graphTimelineTrack.addEventListener("pointermove", (event) => {
		const drag = graphTimelineDrag;
		if (drag?.pointerId !== event.pointerId) return;
		const min = Number(graphTimelineStart.min);
		const max = Number(graphTimelineEnd.max);
		const delta = ((event.clientX - drag.x) / drag.width) * (max - min);
		if (drag.target === startHandle) {
			setTimelineStart(drag.min + delta);
		} else if (drag.target === endHandle) {
			setTimelineEnd(drag.max + delta);
		} else {
			const shift = Math.min(max - drag.max, Math.max(min - drag.min, delta));
			graphTimelineStart.valueAsNumber = drag.min + shift;
			graphTimelineEnd.valueAsNumber = drag.max + shift;
		}
		updateGraphZoom();
	});
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
		graphTimelineTrack.addEventListener(type, (event) => {
			if (graphTimelineDrag?.pointerId === event.pointerId)
				graphTimelineDrag = undefined;
		});
	}
}

const graphVerticalMargins = {
	id: "graphVerticalMargins",
	afterLayout(chart) {
		const margin = 20;
		const { height } = chart.chartArea;
		const scale = chart.scales.y;
		const { min, max } = scale.getMinMax(false);
		if (
			height <= 2 * margin ||
			!Number.isFinite(min) ||
			!Number.isFinite(max) ||
			max <= min
		)
			return;

		// Fit the plotted values into the space between the two pixel margins.
		const padding = ((max - min) * margin) / (height - 2 * margin);
		scale.min = min - padding;
		scale.max = max + padding;
		scale.ticks = scale.ticks.filter(
			(tick) => tick.value >= scale.min && tick.value <= scale.max,
		);
		scale.configure();
	},
};

function updateCharts() {
	const competition = selectedCompetition();
	const groups = groupWeights(GLOBALWeightData);
	renderRecordList(groups, competition);
	renderCompetitionNotice();
	if (!chartReady) return;

	const mode = GLOBALmode;
	const darkMode = document.body.classList.contains("dark");
	const themeStyles = getComputedStyle(document.body);
	const color = darkMode
		? themeStyles.getPropertyValue("--on-surface-variant").trim()
		: undefined;
	const gridColor = darkMode
		? themeStyles.getPropertyValue("--outline-variant").trim()
		: undefined;
	const datasets = createDatasets(groups, mode, darkMode);
	const pointOptions = showGraphPoints
		? {}
		: { radius: 0, hoverRadius: 0, hitRadius: 4 };
	const annotations = goalLines(groups, competition, mode, darkMode);
	const referenceValues = [
		annotations.lineStart?.yMin,
		annotations.goalLine?.yMin,
	].filter(Number.isFinite);
	const xAxis = {
		type: "time",
		...syncGraphTimeline(),
		time: {
			unit: "day",
			displayFormats: { day: "dd MMM" },
			tooltipFormat: "dd MMM yyyy",
		},
		grid: { color: gridColor },
		border: { color: gridColor },
		ticks: { autoSkip: true, maxRotation: 0, minRotation: 0 },
	};
	const tooltip = { callbacks: {} };
	if (competition) {
		xAxis.ticks.callback = (value) => competitionTickLabel.format(value);
		tooltip.callbacks.title = (items) =>
			competitionDateLabel.format(items[0].parsed.x);
	}
	const yAxis = {
		grid: { color: gridColor },
		border: { color: gridColor },
		title: {
			display: true,
			text:
				mode === "Absolute"
					? "Weight (kg)"
					: mode === "Relative"
						? "Weight Change (kg)"
						: "Progress (%)",
		},
		reverse: mode === "Progress",
		suggestedMin: referenceValues.length
			? Math.min(...referenceValues)
			: undefined,
		suggestedMax: referenceValues.length
			? Math.max(...referenceValues)
			: undefined,
	};

	if (chartInstance) {
		chartInstance.data.datasets = datasets;
		chartInstance.options.color = color;
		chartInstance.options.elements.point = pointOptions;
		chartInstance.options.scales.x = xAxis;
		chartInstance.options.scales.y = yAxis;
		chartInstance.options.plugins.annotation.annotations = annotations;
		chartInstance.options.plugins.tooltip = tooltip;
		chartInstance.update();
		return;
	}

	chartInstance = new Chart(document.getElementById("ProgressGraph"), {
		type: "line",
		data: { datasets },
		plugins: [graphVerticalMargins],
		options: {
			color,
			elements: { point: pointOptions },
			responsive: true,
			maintainAspectRatio: false,
			animation: { duration: 0 },
			scales: { x: xAxis, y: yAxis },
			plugins: {
				tooltip,
				legend: {
					position: "top",
					onClick(event, item, legend) {
						const chart = legend.chart;
						const { participantId } = chart.data.datasets[item.datasetIndex];
						toggleHiddenParticipant(participantId);
						chart.setDatasetVisibility(
							item.datasetIndex,
							!GLOBALHiddenSeries.has(participantId),
						);
						chart.update();
					},
				},
				annotation: { annotations },
			},
		},
	});
}

function openWeightForm() {
	if (!isParticipantAccount()) return;
	clearTimeout(weightSaveToastTimeout);
	weightSaveToast.textContent = "";
	weightFormNotice.textContent = "";
	submitButton.textContent = "Submit";
	weightFormDialog.showModal();
	weightInput.focus();
	vibrateFeedback();
}

async function logWeight(event) {
	event.preventDefault();
	if (weightFormDialog.inert || submitButton.disabled || !isParticipantAccount()) {
		return;
	}

	const weight = weightInput.valueAsNumber;
	if (!Number.isFinite(weight) || weight <= 0) {
		weightFormNotice.textContent = "Enter a weight greater than 0 kg.";
		weightInput.focus();
		return;
	}
	submitButton.disabled = true;
	cancelWeightButton.disabled = true;
	weightInput.readOnly = true;
	weightFormNotice.textContent = "Saving…";

	let savedWeight;
	try {
		savedWeight = await pocketBase.collection("weights").create({
			weight,
			user: currentUser.id,
		});
		if (!savedWeight?.id)
			throw new Error("PocketBase did not return a saved weigh-in.");
	} catch (error) {
		weightFormNotice.textContent = saveResultIsUncertain(error)
			? "Couldn’t confirm the save. Check your weigh-ins before trying again."
			: "Couldn’t save the weigh-in. Check the value and try again.";
		console.error("Error logging weight:", error);
		return;
	} finally {
		submitButton.disabled = false;
		cancelWeightButton.disabled = false;
		weightInput.readOnly = false;
	}

	vibrateFeedback(20);
	dismissDialog(weightFormDialog, () => {
		weightForm.reset();
		weightSaveToast.textContent = "Weigh-in saved.";
		weightSaveToastTimeout = setTimeout(() => {
			weightSaveToast.textContent = "";
		}, 4000);
	});
	void loadWeights();
}

function setSigninDialogMode(mode, message = "") {
	showNotice(signinNotice, message);
	if (mode === "loading") {
		// Randomly choose one line
		const chosen = Math.floor(Math.random() * loadingTextLines.length);

		// Hide all lines except the chosen one
		loadingTextLines.forEach((line, index) => {
			line.style.display = index === chosen ? "block" : "none";
		});
		sid_progress.style.display = "block";
		sid_words.style.display = "none";
		signindialog.showModal();
	} else if (mode === "signin") {
		sid_progress.style.display = "none";
		sid_words.style.display = "block";
		signindialog.showModal();
	} else if (mode === "closed") {
		dismissDialog(signindialog, () => {
			sid_progress.style.display = "none";
			sid_words.style.display = "none";
		});
	}
}

async function setupAppCache() {
	if (!("serviceWorker" in navigator) || location.protocol === "file:") return;

	const updateButton = document.getElementById("appUpdateButton");
	let currentRelease = document.documentElement.dataset.appRelease;
	let currentVersion = appVersion;
	navigator.serviceWorker.addEventListener("message", ({ data }) => {
		if (data?.type !== "WEIGHT_APP_RELEASE" || !data.release) return;
		currentRelease ??= data.release;
		if (data.release === currentRelease) {
			currentVersion ??= data.version;
			updateButton.hidden = true;
			return;
		}

		const label = "Update available!";
		if (data.version && currentVersion && currentVersion !== data.version) {
			const arrow = document.createElement("i");
			arrow.className = "small";
			arrow.setAttribute("aria-hidden", "true");
			arrow.textContent = "arrow_forward";
			const fromVersion = `v${currentVersion}`;
			const toVersion = `v${data.version}`;
			updateButton.replaceChildren(`${label} ${fromVersion}`, arrow, toVersion);
			updateButton.setAttribute(
				"aria-label",
				`${label} ${fromVersion} to ${toVersion}`,
			);
		} else {
			updateButton.textContent = data.version
				? `${label} v${data.version}`
				: label;
			updateButton.removeAttribute("aria-label");
		}
		updateButton.hidden = false;
	});
	updateButton.addEventListener("click", () => {
		if (!document.querySelector("dialog[open]")) location.reload();
	});

	try {
		await navigator.serviceWorker.register("./sw.js");
		const registration = await navigator.serviceWorker.ready;
		const checkForUpdate = (refresh = true) => {
			registration.active?.postMessage({
				type: "CHECK_WEIGHT_APP_RELEASE",
				refresh,
			});
		};
		navigator.serviceWorker.addEventListener("controllerchange", () =>
			checkForUpdate(),
		);
		checkForUpdate(Boolean(currentRelease));
		document.addEventListener("visibilitychange", () => {
			if (document.visibilityState === "visible") checkForUpdate();
		});
		window.addEventListener("online", () => checkForUpdate());
	} catch (error) {
		console.warn("Couldn’t set up the app cache:", error);
	}
}

function applyTheme(darkMode) {
	document.body.classList.toggle("dark", darkMode);
	document.body.classList.toggle("light", !darkMode);
	darkModeSwitch.setAttribute("aria-checked", String(darkMode));
	document.querySelector('meta[name="theme-color"]').content = getComputedStyle(
		document.body,
	)
		.getPropertyValue("--background")
		.trim();
	if (chartInstance) updateCharts();
}

function saveGraphOptions() {
	try {
		localStorage.setItem(
			graphOptionsKey,
			JSON.stringify({ showGraphPoints, smoothGraph }),
		);
	} catch {
		// Graph options still apply for this visit when browser storage is blocked.
	}
}

function disableSite() {
	try {
		localStorage.setItem(siteDisabledKey, "true");
	} catch {
		// The current page can still be disabled when browser storage is blocked.
	}
	showSiteDisabled();
}

function initGraphCallDialog() {
	const dialog = document.getElementById("graphCallDialog");
	const ringtone = document.getElementById("graphCallRingtone");
	let vibrationTimer;

	function vibrateRing() {
		vibrateFeedback([350, 140, 350]);
	}

	function startRinging() {
		if (!dialog.open || document.hidden) return;
		if (ringtone.paused) void ringtone.play().catch(() => {});
		if (
			vibrationTimer !== undefined ||
			!navigator.vibrate ||
			navigator.userActivation?.hasBeenActive === false
		) {
			return;
		}
		vibrateRing();
		vibrationTimer = setInterval(vibrateRing, 2200);
	}

	function stopRinging() {
		ringtone.pause();
		if (vibrationTimer === undefined) return;
		clearInterval(vibrationTimer);
		vibrationTimer = undefined;
		vibrateFeedback(0);
	}

	function closeCall() {
		stopRinging();
		dialog.close();
	}

	function finishCall() {
		if (!dialog.open) return;
		closeCall();
		disableSite();
	}

	for (const button of dialog.querySelectorAll(".call-action")) {
		button.addEventListener("click", (event) => {
			if (event.pointerType !== "touch") finishCall();
		});
		button.addEventListener("pointerdown", (event) => {
			if (event.isPrimary && event.pointerType === "touch") {
				button.setPointerCapture(event.pointerId);
			}
		});
		button.addEventListener("pointerup", (event) => {
			if (
				button.hasPointerCapture(event.pointerId) &&
				button.contains(document.elementFromPoint(event.clientX, event.clientY))
			) {
				finishCall();
			}
		});
	}
	handleDialogBack(dialog, closeCall);
	dialog.addEventListener("close", () => {
		if (!dialog.open) stopRinging();
	});
	// The lift can be the first event that allows audio or vibration on a touch device.
	document.addEventListener("pointerup", startRinging, true);
	document.addEventListener("touchend", startRinging, true);
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) stopRinging();
		else startRinging();
	});
	window.addEventListener("pagehide", stopRinging);
	window.addEventListener("pageshow", startRinging);

	return function openGraphCallDialog(pointerId) {
		if (dialog.open) return;
		ringtone.currentTime = 0;
		dialog.showModal();
		if (pointerId !== undefined) dialog.setPointerCapture(pointerId);
		startRinging();
	};
}

function initGraphHapticDialog() {
	const dialog = document.getElementById("graphHapticDialog");
	const exitButton = document.getElementById("exitGraphHapticButton");
	const options = document.getElementById("graphHapticOptions");
	let drag;
	let highlightedSwitch;
	let scrollFrame;
	const openGraphCallDialog = initGraphCallDialog();

	function switchAt(target) {
		const option = target?.closest(".settings-switch");
		return options.contains(option) ? option : null;
	}

	function switchAtPoint(x, y) {
		return switchAt(document.elementFromPoint(x, y));
	}

	function highlightSwitch(option, pulse = true) {
		if (pulse && option?.id === "graphCallSwitch") {
			openCall();
			return;
		}
		if (option === highlightedSwitch) return;
		highlightedSwitch?.classList.remove("graph-option-highlighted");
		highlightedSwitch = option;
		highlightedSwitch?.classList.add("graph-option-highlighted");
		if (option && pulse) vibrateFeedback(graphOptionsHighlightPulseDuration);
	}

	function scrollAtEdge() {
		scrollFrame = undefined;
		if (!drag) return;
		const { top, bottom, left, right } = options.getBoundingClientRect();
		const { x, y } = drag;
		if (x < left || x >= right || y < top || y >= bottom) return;

		const edge = Math.min(160, (bottom - top) * 0.4);
		const distance =
			Math.min(0, y - top - edge) + Math.max(0, y - bottom + edge);
		const previousTop = options.scrollTop;
		options.scrollTop += (distance / edge) * 12;
		if (options.scrollTop === previousTop) return;
		highlightSwitch(switchAtPoint(x, y));
		if (drag) scrollFrame = requestAnimationFrame(scrollAtEdge);
	}

	function startDrag(event, selectOnRelease) {
		drag = {
			pointerId: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			selectOnRelease,
		};
		options.setPointerCapture(event.pointerId);
		highlightSwitch(switchAtPoint(drag.x, drag.y), false);
	}

	function finishDrag() {
		cancelAnimationFrame(scrollFrame);
		scrollFrame = undefined;
		drag = undefined;
		highlightSwitch(null);
	}

	function openCall() {
		const pointerId = drag?.pointerId;
		finishDrag();
		openGraphCallDialog(pointerId);
	}

	options.addEventListener("pointerdown", (event) => {
		if (!event.isPrimary || event.button !== 0 || drag) return;
		const option = switchAt(event.target);
		if (!option) return;
		event.preventDefault();
		option.focus({ preventScroll: true });
		startDrag(event, true);
	});
	options.addEventListener("pointermove", (event) => {
		if (event.pointerId !== drag?.pointerId) return;
		if (event.clientX === drag.x && event.clientY === drag.y) return;
		drag.x = event.clientX;
		drag.y = event.clientY;
		drag.selectOnRelease = true;
		highlightSwitch(switchAtPoint(drag.x, drag.y));
		if (drag) scrollFrame ??= requestAnimationFrame(scrollAtEdge);
	});
	options.addEventListener("pointerup", (event) => {
		if (event.pointerId !== drag?.pointerId) return;
		const option = drag.selectOnRelease
			? switchAtPoint(event.clientX, event.clientY)
			: null;
		finishDrag();
		option?.click();
	});
	for (const type of ["pointercancel", "lostpointercapture"]) {
		options.addEventListener(type, (event) => {
			if (event.pointerId === drag?.pointerId) finishDrag();
		});
	}
	options.addEventListener("contextmenu", (event) => {
		if (drag) event.preventDefault();
	});
	options.addEventListener("click", (event) => {
		// Pointer presses select on release. Keyboard and programmatic clicks use this handler directly.
		if (event.detail || event.pointerType) return;
		const option = switchAt(event.target);
		if (!option) return;
		if (option.id === "graphCallSwitch") {
			openCall();
			return;
		}
		const checked = option.getAttribute("aria-checked") !== "true";
		option.setAttribute("aria-checked", String(checked));
		vibrateFeedback(graphOptionsPulseDuration);
		if (!checked) return;

		if (option === exitButton) {
			dialog.close();
		} else if (option.id === "disableSiteSwitch") {
			finishDrag();
			disableSite();
		}
	});
	handleDialogBack(dialog, () => dialog.close());
	dialog.addEventListener("close", () => {
		if (dialog.open) return;
		finishDrag();
		graphOptionsButton.focus({ preventScroll: true });
	});

	return function openGraphHapticDialog(event) {
		const prefixes = [
			"Wibble", "Quonk", "Flarp", "Zibble", "Plim",
			"Grunk", "Snorp", "Blonk", "Dweez", "Yorp",
		];
		const suffixes = [
			"Baloofer", "Crankle", "Fizzmod", "Glooble", "Morbler",
			"Noodleflux", "Ploovis", "Skronklet", "Trundlezap", "Wompulator",
		];
		const rows = document.createDocumentFragment();
		for (const prefix of prefixes) {
			for (const suffix of suffixes) {
				const option = document.createElement("button");
				option.type = "button";
				option.className = "settings-row settings-switch ripple";
				option.setAttribute("role", "switch");
				option.setAttribute("aria-checked", "false");
				const label = document.createElement("span");
				if (rows.childElementCount === 49) {
					option.id = "disableSiteSwitch";
					label.textContent = "Disable Site";
				} else {
					label.textContent = `${prefix} ${suffix}`;
				}
				const track = document.createElement("span");
				track.className = "settings-switch-track";
				track.setAttribute("aria-hidden", "true");
				option.append(label, track);
				rows.append(option);
			}
		}
		rows.lastElementChild.id = "graphCallSwitch";
		exitButton.setAttribute("aria-checked", "false");
		options.replaceChildren(exitButton, rows);
		dialog.showModal();
		options.scrollTop = 0;
		startDrag(event, false);
	};
}

function positionGraphOptions() {
	if (!graphOptionsDialog.open || graphOptionsDialog.inert) return;

	const gap = 8;
	const { clientWidth, clientHeight } = document.documentElement;
	const bodyStyle = getComputedStyle(document.body);
	const safeTop = parseFloat(bodyStyle.paddingTop);
	const safeBottom = clientHeight - parseFloat(bodyStyle.paddingBottom);
	const topLimit = safeTop + gap;
	const leftLimit = parseFloat(bodyStyle.paddingLeft) + gap;
	const rightLimit = clientWidth - parseFloat(bodyStyle.paddingRight) - gap;
	const bottomLimit = safeBottom - gap;
	const trigger = graphOptionsButton.getBoundingClientRect();
	if (trigger.bottom <= safeTop || trigger.top >= safeBottom) {
		dismissDialog(graphOptionsDialog);
		return;
	}

	const plot = graphPlot.getBoundingClientRect();
	const {
		offsetWidth,
		offsetHeight,
		clientHeight: dialogHeight,
		scrollHeight,
	} = graphOptionsDialog;
	const height = scrollHeight + offsetHeight - dialogHeight;
	const above = Math.min(trigger.top, plot.top) - gap;
	const beside = plot.right + gap;
	let left = Math.max(
		leftLimit,
		Math.min(trigger.right - offsetWidth, rightLimit - offsetWidth),
	);
	let maxHeight = Math.max(0, bottomLimit - topLimit);
	let top;
	if (above - height >= topLimit) {
		top = above - height;
	} else if (beside + offsetWidth <= rightLimit) {
		left = beside;
		top = Math.max(topLimit, Math.min(trigger.top, bottomLimit - height));
	} else {
		const chartBottom =
			graphPlot.parentElement.getBoundingClientRect().bottom + gap;
		const below =
			chartBottom + height <= bottomLimit ? chartBottom : plot.bottom + gap;
		const spaceBelow = bottomLimit - below;
		const spaceAbove = above - topLimit;
		const openAbove = height > spaceBelow && spaceAbove > spaceBelow;
		top = openAbove ? topLimit : below;
		maxHeight = Math.max(0, openAbove ? spaceAbove : spaceBelow);
	}

	// Keep the opening motion outside the plot if the menu has to move beside or below it.
	const originX = left >= plot.right ? left : trigger.left + trigger.width / 2;
	const originY = top >= plot.bottom ? top : trigger.top + trigger.height / 2;
	Object.assign(graphOptionsDialog.style, {
		left: `${left}px`,
		top: `${top}px`,
		maxBlockSize: `${maxHeight}px`,
		transformOrigin: `${originX - left}px ${originY - top}px`,
	});
}

function initGraphOptionsDialog() {
	let press;
	let suppressPointerClick = false;
	let highlightedOption;
	const openGraphHapticDialog = initGraphHapticDialog();

	function openGraphOptions() {
		graphOptionsDialog.show();
		graphOptionsButton.setAttribute("aria-expanded", "true");
		positionGraphOptions();
	}

	function highlightOption(option) {
		if (option === highlightedOption) return;
		highlightedOption?.classList.remove("graph-option-highlighted");
		highlightedOption = option;
		highlightedOption?.classList.add("graph-option-highlighted");
		if (option) vibrateFeedback(graphOptionsHighlightPulseDuration);
	}

	function optionAt(target) {
		return graphOptionsDialog.contains(target)
			? target.closest(".settings-switch")
			: null;
	}

	function movedFromPress(event) {
		return Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 6;
	}

	function finishPress() {
		press = undefined;
		highlightOption(null);
	}

	graphOptionsButton.addEventListener("pointerdown", (event) => {
		if (!event.isPrimary || event.button !== 0 || press) return;
		vibrateFeedback(44);
		suppressPointerClick = false;
		if (graphOptionsDialog.open) return;

		event.preventDefault();
		press = {
			pointerId: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			optionCrossings: 0,
		};
		suppressPointerClick = true;
		graphOptionsButton.setPointerCapture(event.pointerId);
		openGraphOptions();
		graphOptionsDialog.focus({ preventScroll: true });
	});
	graphOptionsButton.addEventListener(
		"touchstart",
		(event) => {
			// Claim the touch before the browser recognizes its own long-press gesture.
			if (press || !graphOptionsDialog.open) event.preventDefault();
		},
		{ passive: false },
	);
	graphOptionsButton.addEventListener("pointermove", (event) => {
		if (event.pointerId !== press?.pointerId || graphOptionsDialog.inert) return;
		const option = movedFromPress(event)
			? optionAt(document.elementFromPoint(event.clientX, event.clientY))
			: null;
		highlightOption(option);
		if (!option || option === press.lastOption) return;
		if (press.lastOption) press.optionCrossings++;
		press.lastOption = option;
		if (press.optionCrossings === 20) {
			finishPress();
			graphOptionsDialog.close();
			openGraphHapticDialog(event);
		}
	});
	graphOptionsButton.addEventListener("pointerup", (event) => {
		if (event.pointerId !== press?.pointerId) return;
		const dragged = movedFromPress(event);
		finishPress();
		if (!dragged || !graphOptionsDialog.open || graphOptionsDialog.inert)
			return;

		const target = document.elementFromPoint(event.clientX, event.clientY);
		const option = optionAt(target);
		if (option) {
			vibrateFeedback(graphOptionsPulseDuration);
			option.click();
			dismissDialog(graphOptionsDialog);
		} else if (
			!graphOptionsButton.contains(target) &&
			!graphOptionsDialog.contains(target)
		) {
			dismissDialog(graphOptionsDialog);
		}
	});
	for (const type of ["pointercancel", "lostpointercapture"]) {
		graphOptionsButton.addEventListener(type, (event) => {
			if (event.pointerId === press?.pointerId) {
				finishPress();
				dismissDialog(graphOptionsDialog);
			}
		});
	}
	graphOptionsButton.addEventListener("contextmenu", (event) => {
		if (press) event.preventDefault();
	});
	graphOptionsButton.addEventListener("click", (event) => {
		// A captured pointer can still emit a click on the trigger after pointerup.
		if (suppressPointerClick && (event.detail > 0 || event.pointerType)) {
			suppressPointerClick = false;
			return;
		}
		if (graphOptionsDialog.open) {
			dismissDialog(graphOptionsDialog);
			return;
		}
		openGraphOptions();
	});
	graphOptionsDialog.addEventListener("close", () => {
		if (graphOptionsDialog.open) return;
		finishPress();
		graphOptionsButton.setAttribute("aria-expanded", "false");
	});
	document.addEventListener("click", (event) => {
		if (
			graphOptionsDialog.open &&
			!graphOptionsDialog.contains(event.target) &&
			!graphOptionsButton.contains(event.target)
		) {
			dismissDialog(graphOptionsDialog);
		}
	});
	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape" && graphOptionsDialog.open) {
			event.preventDefault();
			dismissDialog(graphOptionsDialog, () =>
				graphOptionsButton.focus({ preventScroll: true }),
			);
		}
	});
	window.addEventListener("resize", positionGraphOptions);
	window.addEventListener("scroll", positionGraphOptions, { passive: true });
}

function init() {
	applyTheme(document.body.classList.contains("dark"));
	darkModeSwitch.addEventListener("click", () => {
		const darkMode = !document.body.classList.contains("dark");
		vibrateFeedback();
		applyTheme(darkMode);
		try {
			localStorage.setItem(themePreferenceKey, darkMode ? "dark" : "light");
		} catch {
			// The theme can still be changed for this visit.
		}
	});
	const tabs = [...GraphTabs.querySelectorAll("button")];
	try {
		const savedMode = localStorage.getItem(chartModeKey);
		if (tabs.some((tab) => tab.value === savedMode)) GLOBALmode = savedMode;
	} catch {
		// The default view is available when browser storage is blocked.
	}
	tabs.forEach((tab) => {
		tab.setAttribute("aria-pressed", String(tab.value === GLOBALmode));
		tab.addEventListener("click", () => {
			if (GLOBALmode === tab.value) return;
			GraphTabs.querySelector('[aria-pressed="true"]').setAttribute(
				"aria-pressed",
				"false",
			);
			tab.setAttribute("aria-pressed", "true");
			GLOBALmode = tab.value;
			vibrateFeedback();
			try {
				localStorage.setItem(chartModeKey, GLOBALmode);
			} catch {
				// The view can still be changed for this visit.
			}
			updateCharts();
		});
	});
	logWeightButtons.forEach((button) =>
		button.addEventListener("click", openWeightForm),
	);
	weightForm.addEventListener("submit", logWeight);
	const cancelWeightForm = () => {
		if (!submitButton.disabled) dismissDialog(weightFormDialog);
	};
	cancelWeightButton.addEventListener("click", cancelWeightForm);
	handleDialogBack(weightFormDialog, cancelWeightForm);
	competitionSelect.addEventListener("change", () => {
		rememberCompetition(competitionSelect.value);
		void refreshCompetitionWeights();
	});
	showNotice(
		document.getElementById("settingsAppVersion"),
		appVersion ? `v${appVersion}` : "",
	);
	settingsButton.addEventListener("click", () => {
		settingsDialog.classList.remove("settings-returning");
		settingsDialog.showModal();
		if (trackerStarted && !isParticipantAccount()) void loadCompetitions();
		vibrateFeedback();
	});
	const goBackInSettings = () => {
		if (closeSettingsButton.disabled) return;
		if (competitionForm.hidden) dismissDialog(settingsDialog);
		else dismissCompetitionPage();
	};
	closeSettingsButton.addEventListener("click", goBackInSettings);
	handleDialogBack(settingsDialog, goBackInSettings);
	initGraphOptionsDialog();
	try {
		const savedOptions = JSON.parse(localStorage.getItem(graphOptionsKey));
		showGraphPoints = savedOptions?.showGraphPoints !== false;
		smoothGraph = savedOptions?.smoothGraph === true;
	} catch {
		// Use the defaults if saved options cannot be read.
	}
	graphPointsSwitch.setAttribute("aria-checked", String(showGraphPoints));
	graphSmoothingSwitch.setAttribute("aria-checked", String(smoothGraph));
	graphPointsSwitch.addEventListener("click", (event) => {
		showGraphPoints = !showGraphPoints;
		graphPointsSwitch.setAttribute("aria-checked", String(showGraphPoints));
		if (event.isTrusted) vibrateFeedback(graphOptionsPulseDuration);
		saveGraphOptions();
		updateCharts();
	});
	graphSmoothingSwitch.addEventListener("click", (event) => {
		smoothGraph = !smoothGraph;
		graphSmoothingSwitch.setAttribute("aria-checked", String(smoothGraph));
		if (event.isTrusted) vibrateFeedback(graphOptionsPulseDuration);
		saveGraphOptions();
		updateCharts();
	});
	initGraphTimeline();
	newCompetitionButton.addEventListener("click", openCompetitionForm);
	competitionFriends.addEventListener("change", () => {
		if (!closeSettingsButton.disabled)
			createCompetitionButton.disabled = !selectedFriends().length;
	});
	competitionForm.addEventListener("submit", createCompetition);
	renderSignInForm();
	void tryRestoreAuth();
	void setupAppCache();
}
if (!siteDisabled) init();
