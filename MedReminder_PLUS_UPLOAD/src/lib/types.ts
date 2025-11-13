export type UUID = string
export type User = { id:UUID; name:string; birthdate:string; timeZone:string; preReminderMinutes:number; repeatReminderMinutes:number; maxRepeats:number }
export type ParsedDirections = { dose:string; frequency:'daily'|'twice-daily'|'every-x-hours'|'custom'; times:string[]; everyXHours?:number; special?:string; spokenText?:string }
export type Medication = { id:UUID; name:string; strength?:string; form?:string; image?:string; sourcePhotos?:string[]; directionsRaw?:string; parsed:ParsedDirections; startDate:string; endDate?:string|null; notes?:string; createdAt:string }
export type Adherence = { medId:UUID; timeISO:string; action:'took'|'snooze'; repeats?:number }