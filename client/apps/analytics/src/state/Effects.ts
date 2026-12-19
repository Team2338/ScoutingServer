import {
	AppState,
	CommentsForEvent,
	Inspection,
	ImageInfo,
	Match,
	MatchResponse,
	Team,
	GlobalObjectiveStats,
	ImageInfoResponse
} from '../models';
import { authEngine } from '@gearscout/shared-engines';
import commentService from '../service/CommentService';
import imageModelService from '../service/ImageModelService';
import inspectionModelService from '../service/InspectionModelService';
import gearscoutService from '../service/GearscoutService';
import matchModelService from '../service/MatchModelService';
import statModelService from '../service/StatModelService';
import teamModelService from '../service/TeamModelService';
import {
	calculateGlobalStatsStart,
	calculateGlobalStatsSuccess,
	calculateTeamStatsStart,
	calculateTeamStatsSuccess,
	createUserFail,
	createUserStart,
	createUserSuccess,
	getCommentsFail,
	getCommentsStart,
	getCommentsSuccess,
	getCsvStart,
	getCsvSuccess,
	getEventImageInfoFail,
	getEventImageInfoStart,
	getEventImageInfoSuccess,
	getEventsFail,
	getEventsStart,
	getEventsSuccess,
	getInspectionsFail,
	getInspectionsStart,
	getInspectionsSuccess,
	getMatchesFail,
	getMatchesStart,
	getMatchesSuccess,
	hideEventSuccess,
	hideInspectionColumnStart,
	loginAsMemberFail,
	loginAsMemberStart,
	loginAsMemberSuccess,
	loginSuccess,
	logoutSuccess,
	replaceMatch,
	selectEventSuccess,
	selectLangSuccess,
	setHiddenInspectionColumnsStart,
	setOwnTeamSuccess,
	showInspectionColumnStart,
	unhideEventSuccess
} from './Actions';
import { getUsersFail, getUsersStart, getUsersSuccess, updateUserRoleSuccess } from './src/UserManagementSlice';
import { AppDispatch } from './Store';
import {
	IEventInfo,
	ITokenModel,
	IUserInfo,
	Language,
	LanguageInfo,
	UserRole
} from '@gearscout/shared-models';

type GetState = () => AppState;

export const initApp = () => async (dispatch: AppDispatch) => {
	const isMember: boolean = attemptMemberLoginFromStorage(dispatch);

	if (!isMember) {
		attemptGuestLoginFromStorage(dispatch);
	}

	const language: Language = getPreferredLanguage();
	if (language) {
		dispatch(selectLangSuccess(language));
	}

	const hiddenInspectionColumns: string = localStorage.getItem('hiddenInspectionColumns');
	if (hiddenInspectionColumns) {
		const splitColumns: string[] = hiddenInspectionColumns.split('|:');
		dispatch(setHiddenInspectionColumnsStart(splitColumns));
	}
};

const attemptMemberLoginFromStorage = (dispatch: AppDispatch): boolean => {
	const memberString: string = localStorage.getItem('member');
	const tokenString: string = localStorage.getItem('tokenString');
	const selectedEventString: string = localStorage.getItem('selectedEvent');

	if (memberString && tokenString) {
		// TODO: check if token is still valid
		// TODO: dispatch loginAsMemberStart if token validation requires an HTTP request
		const member: IUserInfo = JSON.parse(memberString);
		const token: ITokenModel = authEngine.createTokenModel(tokenString);
		const selectedEvent: IEventInfo = JSON.parse(selectedEventString);

		dispatch(loginAsMemberSuccess(member, tokenString, token));
		dispatch(selectEvent(selectedEvent));

		return true;
	}

	return false;
};

const attemptGuestLoginFromStorage = (dispatch: AppDispatch): void => {
	const teamNumber: string = localStorage.getItem('teamNumber');
	const gameYear: string = localStorage.getItem('gameYear');
	const username: string = localStorage.getItem('username');
	const eventCode: string = localStorage.getItem('eventCode');
	const secretCode: string = localStorage.getItem('secretCode');

	// Only login if all information is present
	if (teamNumber && username && eventCode && secretCode) {
		dispatch(loginSuccess({
			gameYear: gameYear ? Number(gameYear) : new Date().getFullYear(),
			teamNumber: Number(teamNumber),
			username: username,
			eventCode: eventCode,
			secretCode: secretCode
		}));
	}
};

const getPreferredLanguage = (): Language => {
	// Attempt to get saved language preference
	let language: Language = localStorage.getItem('language') as Language;
	if (language) {
		return language;
	}

	// Attempt to get the browser's language
	const browserPreference: string = window.navigator.language
		.trim()
		.split(/[-_]/)[0]; // Converts 'en-us' or 'en_us' to just 'en'
	language = Object.entries(LanguageInfo)
		.find(([, info]) => info.code === browserPreference)[1]
		.key;
	if (language) {
		return language;
	}

	return undefined;
};

export const selectLanguage = (language: Language) => async (dispatch: AppDispatch) => {
	dispatch(selectLangSuccess(language));
	localStorage.setItem('language', language);
};

export const setHiddenInspectionColumns = (columns: string[]) => async (dispatch: AppDispatch) => {
	dispatch(setHiddenInspectionColumnsStart(columns));
	localStorage.setItem('hiddenInspectionColumns', columns.join('|:'));
};

export const hideInspectionColumn = (column: string) => async (dispatch: AppDispatch, getState: GetState) => {
	dispatch(hideInspectionColumnStart(column));

	const hiddenColumns: string[] = getState().inspections.hiddenQuestionNames;
	localStorage.setItem('hiddenInspectionColumns', hiddenColumns.join('|:'));
};

export const showInspectionColumn = (column: string) => async (dispatch: AppDispatch, getState: GetState) => {
	dispatch(showInspectionColumnStart(column));

	const hiddenColumns: string[] = getState().inspections.hiddenQuestionNames;
	localStorage.setItem('hiddenInspectionColumns', hiddenColumns.join('|:'));
};

export const login = (data: {
	teamNumber: number;
	gameYear: number;
	username: string;
	eventCode: string;
	secretCode: string;
}) => async (dispatch: AppDispatch) => {
	localStorage.setItem('gameYear', data.gameYear.toString());
	localStorage.setItem('teamNumber', data.teamNumber.toString());
	localStorage.setItem('username', data.username);
	localStorage.setItem('eventCode', data.eventCode);
	localStorage.setItem('secretCode', data.secretCode);

	dispatch(loginSuccess(data));
};

export const logout = () => async (dispatch: AppDispatch) => {
	localStorage.clear();

	dispatch(logoutSuccess());
};

export const loginAsMember = (
	email: string,
	password: string
) => async (dispatch: AppDispatch) => {
	console.log('Logging in as member');
	dispatch(loginAsMemberStart());

	try {
		const response = await gearscoutService.login(email, password);
		const user: IUserInfo = response.data.user;
		const tokenString: string = response.data.token;
		const token: ITokenModel = authEngine.createTokenModel(tokenString);

		localStorage.setItem('member', JSON.stringify(user));
		localStorage.setItem('tokenString', tokenString);

		dispatch(loginAsMemberSuccess(user, tokenString, token));
	} catch (error) {
		console.log('Error logging in as member', error);
		dispatch(loginAsMemberFail('Invalid email/password combination'));
		throw new Error(error.message, error);
	}
};

export const createUser = (data: {
	email: string,
	password: string,
	teamNumber: number;
	username: string;
}) => async (dispatch: AppDispatch) => {
	console.log('Creating user');
	dispatch(createUserStart());

	try {
		const response = await gearscoutService.createUser(data);
		const user: IUserInfo = response.data.user;
		const tokenString: string = response.data.token;
		const token: ITokenModel = authEngine.createTokenModel(tokenString);

		localStorage.setItem('member', JSON.stringify(user));
		localStorage.setItem('tokenString', tokenString);

		dispatch(createUserSuccess(user, tokenString, token));
	} catch (error) {
		console.log('Error creating user', error);
		dispatch(createUserFail('Error creating user'));
		throw new Error('Error creating user', error);
	}
};


// export const getAllData = () => async (dispatch: AppDispatch, getState: GetState) => {
// 	console.log('Getting all data');
// 	dispatch(getCsvData());
// 	await getMatches(dispatch, getState);
// 	await getTeams()(dispatch, getState);
// 	await getGlobalStats()(dispatch, getState);
// 	console.log('Got all data');
// }
//
// const getMatches = async (dispatch, getState: GetState) => {
// 	console.log('Getting matches');
// 	dispatch(getMatchesStart());
//
// 	try {
// 		const response = await gearscoutService.getMatches(getState().login.teamNumber, getState().login.eventCode, getState().login.secretCode);
// 		const matchResponses: MatchResponse[] = response.data;
// 		const matches: Match[] = matchModelService.convertMatchResponsesToModels(matchResponses);
//
// 		dispatch(getMatchesSuccess(matches, matchResponses));
// 	} catch (error) {
// 		console.error('Error getting matches', error);
// 	}
// };

export const getEvents = () => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Getting events');
	dispatch(getEventsStart());

	try {
		const teamNumber: number = getState().loginV2.user.teamNumber;
		const tokenString: string = getState().loginV2.tokenString;
		const response = await gearscoutService.getEvents(teamNumber, tokenString);
		const events: IEventInfo[] = response.data;
		dispatch(getEventsSuccess(events));
	} catch (error) {
		console.log('Error getting events', error);
		dispatch(getEventsFail('Error getting events'));
	}
};

export const selectEvent = (event: IEventInfo) => async (dispatch: AppDispatch) => {
	localStorage.setItem('selectedEvent', JSON.stringify(event));
	dispatch(selectEventSuccess(event));
};

export const setOwnTeam = (teamNumber: number) => async (dispatch: AppDispatch, getState: GetState) => {
	const member: IUserInfo = {
		...getState().loginV2.user,
		teamNumber: teamNumber
	};
	localStorage.setItem('member', JSON.stringify(member));
	localStorage.removeItem('selectedEvent');
	dispatch(setOwnTeamSuccess(teamNumber));
};

export const getAllData = () => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Getting matches sync');
	dispatch(getMatchesStart());
	dispatch(calculateTeamStatsStart());
	dispatch(calculateGlobalStatsStart());
	dispatch(getCsvData());

	try {
		const response = await gearscoutService.getMatches(
			getState().events.selectedEvent.teamNumber,
			getState().events.selectedEvent.gameYear,
			getState().events.selectedEvent.eventCode,
			getState().events.selectedEvent.secretCode
		);
		const rawMatches: MatchResponse[] = response.data;
		const matches: Match[] = matchModelService.convertMatchResponsesToModels(rawMatches);
		dispatch(getMatchesSuccess(matches, rawMatches));

		console.log('Getting teams sync');
		const teams: Team[] = teamModelService.createTeams(rawMatches);
		dispatch(calculateTeamStatsSuccess(teams));

		console.log('Getting global statistics sync');
		const globalStats: GlobalObjectiveStats[] = statModelService.calculateGlobalStats(teams);
		dispatch(calculateGlobalStatsSuccess(globalStats));

	} catch (error) {
		console.error('Error getting matches', error);
		dispatch(getMatchesFail());
	}
};

export const getCsvData = () => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Getting CSV');

	dispatch(getCsvStart());
	const lastUrl = getState().csv.url;

	try {
		const response = await gearscoutService.getMatchesAsCsv(
			getState().events.selectedEvent.teamNumber,
			getState().events.selectedEvent.gameYear,
			getState().events.selectedEvent.eventCode,
			getState().events.selectedEvent.secretCode
		);
		const csvContent = response.data;
		const csvBlob = new Blob([csvContent], {type: 'text/csv'});

		// Revoke last URL
		if (lastUrl) {
			window.URL.revokeObjectURL(lastUrl);
		}

		const nextUrl = window.URL.createObjectURL(csvBlob);
		dispatch(getCsvSuccess(nextUrl));
	} catch (error) {
		console.error('Error getting CSV', error);
	}
};

export const hideEvent = (event: IEventInfo) => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Hiding event');
	dispatch(hideEventSuccess(event));
	const tokenString: string = getState().loginV2.tokenString;

	try {
		await gearscoutService.hideEvent({
			eventId: event.eventId,
			tokenString: tokenString
		});
	} catch (error) {
		console.error('Error hiding event', error);
	}
};

export const unhideEvent = (event: IEventInfo) => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Unhiding event');
	dispatch(unhideEventSuccess(event));
	const tokenString: string = getState().loginV2.tokenString;

	try {
		await gearscoutService.unhideEvent({
			eventId: event.eventId,
			tokenString: tokenString
		});
	} catch (error) {
		console.error('Error unhiding event', error);
	}
};

export const hideMatch = (match: Match) => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Hiding match');
	try {
		const response = await gearscoutService.hideMatch(
			getState().events.selectedEvent.teamNumber,
			match.id,
			getState().events.selectedEvent.secretCode
		);
		const rawMatch: MatchResponse = response.data;
		const updatedMatch: Match = matchModelService.convertMatchResponseToModel(rawMatch);

		dispatch(replaceMatch(match.id, updatedMatch, rawMatch));
		calculateData(dispatch, getState);
	} catch (error) {
		console.error('Error hiding match', error);
	}
};

export const unhideMatch = (match: Match) => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Unhiding match');
	try {
		const response = await gearscoutService.unhideMatch(
			getState().events.selectedEvent.teamNumber,
			match.id,
			getState().events.selectedEvent.secretCode
		);
		const rawMatch = response.data;
		const updatedMatch: Match = matchModelService.convertMatchResponseToModel(rawMatch);

		dispatch(replaceMatch(match.id, updatedMatch, rawMatch));
		calculateData(dispatch, getState);
	} catch (error) {
		console.error('Error hiding match', error);
	}
};

const calculateData = (dispatch: AppDispatch, getState: GetState) => {
	dispatch(calculateTeamStatsStart());
	dispatch(calculateGlobalStatsStart());

	console.log('Getting teams sync');
	const teams: Team[] = teamModelService.createTeams(getState().matches.raw);
	dispatch(calculateTeamStatsSuccess(teams));

	console.log('Getting global statistics sync');
	const globalStats = statModelService.calculateGlobalStats(teams);
	dispatch(calculateGlobalStatsSuccess(globalStats));
};

// export const getTeams = () => async (dispatch, getState: GetState) => {
// 	console.log('Computing team statistics');
// 	dispatch(calculateTeamStatsStart());
//
// 	const matches = getState().matches.raw.filter((match: MatchResponse) => !match.isHidden); // Filter out hidden matches
// 	const teams: Team[] = teamModelService.createTeams(matches);
// 	teams.sort((a: Team, b: Team) => a.id - b.id); // Sort by team number, ascending
//
// 	dispatch(calculateTeamStatsSuccess(teams));
// };

// export const getGlobalStats = () => async (dispatch, getState: GetState) => {
// 	console.log('Computing global statistics');
// 	dispatch(calculateGlobalStatsStart());
//
// 	const teams = getState().teams.data;
// 	const globalStats = statModelService.calculateGlobalStats(teams);
// 	dispatch(calculateGlobalStatsSuccess(globalStats));
// };

export const getAllImageInfoForEvent = () => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Getting image info for event');
	dispatch(getEventImageInfoStart());

	try {
		const response = await gearscoutService.getImageInfoForEvent({
			teamNumber: getState().events.selectedEvent.teamNumber,
			gameYear: getState().events.selectedEvent.gameYear,
			eventCode: getState().events.selectedEvent.eventCode,
			secretCode: getState().events.selectedEvent.secretCode
		});

		const infoResponses: ImageInfoResponse[] = response.data;
		const info: ImageInfo[] = imageModelService.createImageInfo(infoResponses);
		dispatch(getEventImageInfoSuccess(info));
	} catch (error) {
		console.log('Error getting image info for event', error);
		dispatch(getEventImageInfoFail());
	}
};

export const getInspections = () => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Getting inspections for event');
	dispatch(getInspectionsStart());

	try {
		const response = await gearscoutService.getInspections({
			teamNumber: getState().events.selectedEvent.teamNumber,
			gameYear: getState().events.selectedEvent.gameYear,
			eventCode: getState().events.selectedEvent.eventCode,
			secretCode: getState().events.selectedEvent.secretCode
		});

		const inspections: Inspection[] = inspectionModelService.convertResponsesToModels(response.data);
		const questionNames: string[] = inspectionModelService.getUniqueQuestionNames(response.data);

		dispatch(getInspectionsSuccess(inspections, questionNames));
	} catch (error) {
		console.log('Error getting inspections', error);
		dispatch(getInspectionsFail());
	}
};

export const getComments = () => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Getting comments for event');
	dispatch(getCommentsStart());

	try {
		const response = await gearscoutService.getCommentsForEvent({
			teamNumber: getState().events.selectedEvent.teamNumber,
			gameYear: getState().events.selectedEvent.gameYear,
			eventCode: getState().events.selectedEvent.eventCode,
			secretCode: getState().events.selectedEvent.secretCode
		});

		const comments: CommentsForEvent = commentService.convertResponsesToModels(response.data);
		const topics: string[] = commentService.getUniqueTopics(response.data);
		dispatch(getCommentsSuccess(comments, topics));
	} catch (error) {
		console.log('Error getting comments', error);
		dispatch(getCommentsFail());
	}
};

export const getUsers = () => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Getting users');
	dispatch(getUsersStart());

	try {
		const teamNumber = getState().loginV2.user.teamNumber;
		const tokenString = getState().loginV2.tokenString;
		const response = await gearscoutService.getUsersOnTeam(teamNumber, tokenString);

		const users: IUserInfo[] = response.data;
		dispatch(getUsersSuccess(users));
	} catch (error) {
		console.log('Error getting users', error);
		dispatch(getUsersFail(error));
	}
};

export const updateUserRole = (userId: number, role: UserRole) => async (dispatch: AppDispatch, getState: GetState) => {
	console.log('Updating user role');

	try {
		const tokenString = getState().loginV2.tokenString;
		dispatch(updateUserRoleSuccess({ userId, role }));
		await gearscoutService.updateUserRole({
			userId: userId,
			role: role,
			tokenString: tokenString,
		});
	} catch (error) {
		console.log('Error updating user role', error);
	}
};
